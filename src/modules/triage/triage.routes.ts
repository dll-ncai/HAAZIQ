import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../utils/validate.js';
import { triageOverrideSchema } from './triage.schema.js';
import * as triageService from './triage.service.js';

export async function triageRoutes(app: FastifyInstance) {
    app.post<{ Params: { visitId: string } }>('/visits/:visitId/emergency-screening', { preHandler: [authenticate, requireRole('receptionist', 'bhu_doctor')] }, async (request, reply) => {
        const body = request.body as { is_emergency: boolean, flags: string[] };
        const result = await triageService.emergencyScreening(request.params.visitId, body.is_emergency, body.flags || []);
        return reply.status(200).send(result);
    });

    app.post<{ Params: { visitId: string } }>('/visits/:visitId/triage', { preHandler: [authenticate, requireRole('receptionist', 'bhu_doctor')] }, async (request, reply) => {
        const result = await triageService.runTriage(request.params.visitId);
        return reply.status(201).send(result);
    });

    app.post<{ Params: { visitId: string } }>('/visits/:visitId/triage/override', { preHandler: [authenticate, requireRole('bhu_doctor')] }, async (request, reply) => {
        const body = validateBody(triageOverrideSchema, request.body);
        const result = await triageService.overrideTriage(request.params.visitId, body, request.currentUser!.sub);
        return reply.status(200).send(result);
    });
}
