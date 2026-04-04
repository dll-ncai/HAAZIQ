import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../utils/validate.js';
import { query } from '../../db/pool.js';
import { aiActionSchema, registerVersionSchema, activateVersionSchema } from './ai.schema.js';
import * as aiLogger from './ai.logger.js';
import * as aiVersions from './ai.versions.js';
import { aiConfig } from './ai.config.js';
import { transcribeVoice, processVoiceAudio, transcribeFieldAudio } from './services/voice.service.js';
import { generateIntakeSummary } from './services/intake-summary.service.js';
import { generateSOAP } from './services/soap.service.js';
import { generatePrescriptionDraft } from './services/prescription-draft.service.js';
import { generateReferralLetter } from './services/referral-letter.service.js';

async function runAiService(
    serviceName: string,
    visitId: string,
    doctorId: string | null,
    fn: () => Promise<any>
) {
    const startTime = Date.now();
    let patientId = null;

    // Skip DB lookup for demo visits
    if (visitId !== 'demo-visit') {
        const { rows: visit } = await query('SELECT patient_id FROM visits WHERE id = $1', [visitId]);
        patientId = visit[0]?.patient_id;
    }

    try {
        const result = await fn();
        const latencyMs = Date.now() - startTime;
        const version = await aiVersions.getActiveVersion(serviceName);

        // Skip logging for demo visits as they lack real IDs
        if (visitId === 'demo-visit') {
            return { interaction_id: 'demo-id', ...result };
        }

        const interactionId = await aiLogger.logAiInteraction({
            visitId, patientId, doctorId,
            serviceName: serviceName as any,
            modelVersion: version,
            inputData: { visit_id: visitId },
            outputData: result,
            confidence: result.confidence || 0,
            latencyMs,
        });

        return { interaction_id: interactionId, ...result };
    } catch (err) {
        const latencyMs = Date.now() - startTime;
        const version = await aiVersions.getActiveVersion(serviceName);

        // Skip logging for demo visits in error cases as well
        if (visitId === 'demo-visit') {
            console.error(`AI Service ${serviceName} failed for demo-visit:`, err);
            throw err;
        }

        await aiLogger.logAiInteraction({
            visitId, patientId, doctorId,
            serviceName: serviceName as any,
            modelVersion: version,
            inputData: { visit_id: visitId },
            outputData: {},
            confidence: 0,
            latencyMs,
            errorMessage: (err as Error).message,
        });
        throw err;
    }
}

export async function aiRoutes(app: FastifyInstance) {
    // ── AI Services ──

    app.post<{ Params: { visitId: string } }>('/ai/voice-transcribe/:visitId',
        { preHandler: [authenticate, requireRole('bhu_doctor')] },
        async (request, reply) => {
            if (!aiConfig.services.voice_transcription.enabled) return reply.status(503).send({ error: 'Service disabled' });
            const result = await runAiService('voice_transcription', request.params.visitId, request.currentUser!.sub,
                () => transcribeVoice(request.params.visitId));
            return reply.status(201).send(result);
        }
    );

    app.post<{ Params: { visitId: string } }>('/ai/voice-process/:visitId',
        { preHandler: [authenticate, requireRole('bhu_doctor')] },
        async (request, reply) => {
            if (!aiConfig.services.voice_transcription.enabled) return reply.status(503).send({ error: 'Service disabled' });
            const body = request.body as { audio?: string; transcript?: string };
            const result = await runAiService('voice_transcription', request.params.visitId, request.currentUser!.sub,
                () => processVoiceAudio(request.params.visitId, body.audio, body.transcript));
            return reply.status(201).send(result);
        }
    );


    app.post<{ Params: { visitId: string } }>('/ai/transcribe-field/:visitId',
        { 
            preHandler: async (request: any, reply) => {
                // Allow bypass for testing on the test-voice page in development
                if (process.env.NODE_ENV === 'development' && request.params.visitId === 'demo-visit') {
                    return;
                }
                // Otherwise require normal doctor authentication
                await authenticate(request, reply);
                await requireRole('bhu_doctor')(request, reply);
            }
        },
        async (request, reply) => {
            if (!aiConfig.services.field_transcription.enabled) return reply.status(503).send({ error: 'Service disabled' });
            const body = request.body as { audio: string };
            const result = await runAiService('field_transcription', request.params.visitId, request.currentUser?.sub || null,
                () => transcribeFieldAudio(request.params.visitId, body.audio));
            return reply.status(201).send(result);
        }
    );

    app.post<{ Params: { visitId: string } }>('/ai/intake-summary/:visitId',
        { preHandler: [authenticate, requireRole('receptionist', 'bhu_doctor')] },
        async (request, reply) => {
            if (!aiConfig.services.intake_summary.enabled) return reply.status(503).send({ error: 'Service disabled' });
            const result = await runAiService('intake_summary', request.params.visitId, request.currentUser!.sub,
                () => generateIntakeSummary(request.params.visitId));
            return reply.status(201).send(result);
        }
    );

    app.post<{ Params: { visitId: string } }>('/ai/soap-draft/:visitId',
        { preHandler: [authenticate, requireRole('bhu_doctor')] },
        async (request, reply) => {
            if (!aiConfig.services.soap_generation.enabled) return reply.status(503).send({ error: 'Service disabled' });
            const result = await runAiService('soap_generation', request.params.visitId, request.currentUser!.sub,
                () => generateSOAP(request.params.visitId));
            return reply.status(201).send(result);
        }
    );

    app.post<{ Params: { visitId: string } }>('/ai/prescription-draft/:visitId',
        { preHandler: [authenticate, requireRole('bhu_doctor')] },
        async (request, reply) => {
            if (!aiConfig.services.prescription_draft.enabled) return reply.status(503).send({ error: 'Service disabled' });
            const result = await runAiService('prescription_draft', request.params.visitId, request.currentUser!.sub,
                () => generatePrescriptionDraft(request.params.visitId));
            return reply.status(201).send(result);
        }
    );

    app.post<{ Params: { referralId: string } }>('/ai/referral-letter/:referralId',
        { preHandler: [authenticate, requireRole('bhu_doctor')] },
        async (request, reply) => {
            if (!aiConfig.services.referral_letter.enabled) return reply.status(503).send({ error: 'Service disabled' });
            // Fetch visit_id from referral
            const { rows: ref } = await query('SELECT visit_id FROM referrals WHERE id = $1', [request.params.referralId]);
            if (ref.length === 0) return reply.status(404).send({ error: 'Referral not found' });
            const result = await runAiService('referral_letter', ref[0].visit_id, request.currentUser!.sub,
                () => generateReferralLetter(request.params.referralId));
            return reply.status(201).send(result);
        }
    );

    // ── AI Interaction Actions ──

    app.post<{ Params: { id: string } }>('/ai/interactions/:id/action',
        { preHandler: [authenticate, requireRole('bhu_doctor', 'specialist')] },
        async (request, reply) => {
            const body = validateBody(aiActionSchema, request.body);
            const result = await aiLogger.actionAiInteraction(request.params.id, body.action, request.currentUser!.sub, body.override_reason);
            return reply.send(result);
        }
    );

    app.get('/ai/interactions',
        { preHandler: [authenticate] },
        async (request, reply) => {
            const qs = request.query as any;
            if (!qs.visit_id) return reply.status(400).send({ error: 'visit_id required' });
            return reply.send(await aiLogger.getInteractionsByVisit(qs.visit_id));
        }
    );

    app.get<{ Params: { id: string } }>('/ai/interactions/:id',
        { preHandler: [authenticate] },
        async (request, reply) => {
            return reply.send(await aiLogger.getInteractionById(request.params.id));
        }
    );

    app.get('/ai/analytics',
        { preHandler: [authenticate, requireRole('admin')] },
        async (request, reply) => {
            const qs = request.query as any;
            return reply.send(await aiLogger.getAiAnalytics(qs.date_from || '2020-01-01', qs.date_to || new Date().toISOString()));
        }
    );

    // ── Model Version Management ──

    app.get('/ai/versions',
        { preHandler: [authenticate, requireRole('admin')] },
        async (request, reply) => {
            const qs = request.query as any;
            return reply.send(await aiVersions.listVersions(qs.service_name));
        }
    );

    app.post('/ai/versions',
        { preHandler: [authenticate, requireRole('admin')] },
        async (request, reply) => {
            const body = validateBody(registerVersionSchema, request.body);
            return reply.status(201).send(await aiVersions.registerVersion(
                body.service_name, body.model_name, body.version, body.provider, body.config ?? {}, body.notes
            ));
        }
    );

    app.post('/ai/versions/activate',
        { preHandler: [authenticate, requireRole('admin')] },
        async (request, reply) => {
            const body = validateBody(activateVersionSchema, request.body);
            return reply.send(await aiVersions.activateVersion(body.service_name, body.version));
        }
    );
}
