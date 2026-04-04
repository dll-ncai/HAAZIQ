import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../utils/validate.js';
import { createVisitSchema, completeVisitSchema, updateVisitStatusSchema, updateDispositionSchema } from './visits.schema.js';
import { initialGpDecisionSchema, finalDispositionSchema, specialistVisitFeedbackSchema } from './disposition.schema.js';
import * as visitService from './visits.service.js';

export async function visitRoutes(app: FastifyInstance) {
    app.post('/visits', { preHandler: [authenticate, requireRole('receptionist', 'bhu_doctor')] }, async (request, reply) => {
        const body = validateBody(createVisitSchema, request.body);
        const result = await visitService.createVisit(body, request.currentUser!.facilityId || '');
        return reply.status(201).send(result);
    });

    app.get('/visits/dashboard/reception', { preHandler: [authenticate, requireRole('receptionist', 'admin')] }, async (request, reply) => {
        const date = (request.query as any).date || new Date().toISOString().slice(0, 10);
        return reply.send(await visitService.getReceptionDashboard(request.currentUser!.facilityId || '', date));
    });

    app.get<{ Params: { id: string } }>('/visits/:id', { preHandler: [authenticate] }, async (request, reply) => {
        return reply.send(await visitService.getVisitConsolidated(request.params.id));
    });

    app.put<{ Params: { id: string } }>('/visits/:id/complete', { preHandler: [authenticate, requireRole('bhu_doctor')] }, async (request, reply) => {
        const body = validateBody(completeVisitSchema, request.body);
        return reply.send(await visitService.completeVisit(request.params.id, body));
    });

    app.patch<{ Params: { id: string } }>('/visits/:id/status', { preHandler: [authenticate] }, async (request, reply) => {
        const body = validateBody(updateVisitStatusSchema, request.body) as any;
        return reply.send(await visitService.updateVisitStatus(request.params.id, body.status, body.doctor_id));
    });

    app.post<{ Params: { id: string } }>('/visits/:id/soap', { preHandler: [authenticate, requireRole('bhu_doctor')] }, async (request, reply) => {
        const body = request.body as any;
        return reply.send(await visitService.saveSoapNote(request.params.id, body, request.currentUser!.sub));
    });

    app.post<{ Params: { id: string } }>('/visits/:id/prescriptions', { preHandler: [authenticate, requireRole('bhu_doctor')] }, async (request, reply) => {
        const body = request.body as any;
        return reply.send(await visitService.savePrescription(request.params.id, body, request.currentUser!.sub));
    });

    app.get<{ Params: { id: string } }>('/visits/prescriptions/:id/items', { preHandler: [authenticate] }, async (request, reply) => {
        return reply.send(await visitService.getPrescriptionItems(request.params.id));
    });

    app.post<{ Params: { id: string } }>('/visits/:id/disposition/initial', { preHandler: [authenticate, requireRole('bhu_doctor')] }, async (request, reply) => {
        const body = validateBody(initialGpDecisionSchema, request.body);
        return reply.send(await visitService.saveInitialDisposition(request.params.id, request.currentUser!.sub, body));
    });

    app.post<{ Params: { id: string } }>('/visits/:id/disposition/ai', { preHandler: [authenticate, requireRole('bhu_doctor')] }, async (request, reply) => {
        return reply.send(await visitService.generateAiDispositionSupport(request.params.id));
    });

    app.post<{ Params: { id: string } }>('/visits/:id/disposition/final', { preHandler: [authenticate, requireRole('bhu_doctor')] }, async (request, reply) => {
        const body = validateBody(finalDispositionSchema, request.body);
        return reply.send(await visitService.saveFinalDisposition(request.params.id, body));
    });

    app.post<{ Params: { id: string } }>('/visits/:id/feedback', { preHandler: [authenticate, requireRole('specialist')] }, async (request, reply) => {
        const body = validateBody(specialistVisitFeedbackSchema, request.body);
        return reply.send(await visitService.saveVisitSpecialistFeedback(request.params.id, body));
    });
}
