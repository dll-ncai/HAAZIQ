import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../utils/validate.js';
import { parsePagination, paginatedResult } from '../../utils/pagination.js';
import { createReferralSchema, updateReferralSchema, referralFeedbackSchema, closeReferralSchema } from './referrals.schema.js';
import * as refService from './referrals.service.js';

export async function referralRoutes(app: FastifyInstance) {
    app.post('/referrals', { preHandler: [authenticate, requireRole('bhu_doctor')] }, async (request, reply) => {
        const body = validateBody(createReferralSchema, request.body);
        const result = await refService.createReferral(body, request.currentUser!.sub, request.currentUser!.facilityId || '');
        return reply.status(201).send(result);
    });

    app.get('/referrals/destinations', { preHandler: [authenticate] }, async (request, reply) => {
        return reply.send(await refService.getReferralDestinations());
    });

    app.put<{ Params: { id: string } }>('/referrals/:id', { preHandler: [authenticate, requireRole('bhu_doctor')] }, async (request, reply) => {
        const body = validateBody(updateReferralSchema, request.body);
        return reply.send(await refService.updateReferral(request.params.id, body, request.currentUser!.sub));
    });

    app.post<{ Params: { id: string } }>('/referrals/:id/send', { preHandler: [authenticate, requireRole('bhu_doctor')] }, async (request, reply) => {
        const { ai_narrative_draft } = request.body as any;
        return reply.send(await refService.sendReferral(request.params.id, ai_narrative_draft, request.currentUser!.sub));
    });

    app.get('/referrals', { preHandler: [authenticate] }, async (request, reply) => {
        const qs = request.query as any;
        const user = request.currentUser!;
        const filters: Record<string, string> = {};
        if (qs.status) {
            filters.status = qs.status;
        } else if (user.role === 'specialist') {
            filters.status = 'sent,received,reviewed';
        }
        if (qs.urgency) filters.urgency = qs.urgency;
        if (user.role === 'bhu_doctor') filters.doctor_id = user.sub;
        if (user.role === 'specialist') {
            filters.target_facility_id = user.facilityId || '';
        }
        const params = parsePagination(qs);
        const result = await refService.listReferrals(filters, params.page, params.limit);
        return reply.send(paginatedResult(result.data, result.total, params));
    });

    app.get<{ Params: { id: string } }>('/referrals/:id', { preHandler: [authenticate] }, async (request, reply) => {
        return reply.send(await refService.getReferralById(request.params.id));
    });

    app.post<{ Params: { id: string } }>('/referrals/:id/acknowledge', { preHandler: [authenticate, requireRole('specialist')] }, async (request, reply) => {
        return reply.send(await refService.acknowledgeReferral(request.params.id, request.currentUser!.sub));
    });

    app.post<{ Params: { id: string } }>('/referrals/:id/feedback', { preHandler: [authenticate, requireRole('specialist')] }, async (request, reply) => {
        const body = validateBody(referralFeedbackSchema, request.body);
        return reply.status(201).send(await refService.submitFeedback(request.params.id, body, request.currentUser!.sub));
    });

    app.post<{ Params: { id: string } }>('/referrals/:id/close', { preHandler: [authenticate, requireRole('specialist')] }, async (request, reply) => {
        const body = validateBody(closeReferralSchema, request.body);
        return reply.send(await refService.closeReferral(request.params.id, body, request.currentUser!.sub));
    });

    app.get('/referrals/analytics', { preHandler: [authenticate, requireRole('admin')] }, async (request, reply) => {
        const qs = request.query as any;
        return reply.send(await refService.getReferralAnalytics(qs.date_from || '2020-01-01', qs.date_to || new Date().toISOString()));
    });

    app.get('/referrals/feedback-analytics', { preHandler: [authenticate, requireRole('admin')] }, async (request, reply) => {
        const qs = request.query as any;
        return reply.send(await refService.getFeedbackAnalytics(qs.date_from || '2020-01-01', qs.date_to || new Date().toISOString()));
    });

    app.post('/referrals/classify-feedback', { preHandler: [authenticate, requireRole('admin', 'specialist')] }, async (request, reply) => {
        const { text } = request.body as { text: string };
        if (!text) return reply.status(400).send({ error: 'text is required' });
        return reply.send(refService.classifyFeedbackText(text));
    });
}
