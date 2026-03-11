import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../utils/validate.js';
import { createVisitSchema, completeVisitSchema } from './visits.schema.js';
import * as visitService from './visits.service.js';

export async function visitRoutes(app: FastifyInstance) {
    app.post('/visits', { preHandler: [authenticate, requireRole('receptionist', 'bhu_doctor')] }, async (request, reply) => {
        const body = validateBody(createVisitSchema, request.body);
        const result = await visitService.createVisit(body, request.currentUser!.facilityId || '');
        return reply.status(201).send(result);
    });

    app.get<{ Params: { id: string } }>('/visits/:id', { preHandler: [authenticate] }, async (request, reply) => {
        return reply.send(await visitService.getVisitConsolidated(request.params.id));
    });

    app.put<{ Params: { id: string } }>('/visits/:id/complete', { preHandler: [authenticate, requireRole('bhu_doctor')] }, async (request, reply) => {
        const body = validateBody(completeVisitSchema, request.body);
        return reply.send(await visitService.completeVisit(request.params.id, body));
    });
}
