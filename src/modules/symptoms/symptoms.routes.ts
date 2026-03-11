import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../utils/validate.js';
import { createSymptomsSchema } from './symptoms.schema.js';
import * as symptomService from './symptoms.service.js';
import { query } from '../../db/pool.js';

export async function symptomRoutes(app: FastifyInstance) {
    app.post<{ Params: { visitId: string } }>('/visits/:visitId/symptoms', { preHandler: [authenticate, requireRole('receptionist', 'bhu_doctor')] }, async (request, reply) => {
        const body = validateBody(createSymptomsSchema, request.body);
        const { rows } = await query('SELECT patient_id FROM visits WHERE id = $1', [request.params.visitId]);
        const result = await symptomService.recordSymptoms(request.params.visitId, rows[0].patient_id, body, request.currentUser!.sub);
        return reply.status(201).send(result);
    });

    app.get<{ Params: { visitId: string } }>('/visits/:visitId/symptoms', { preHandler: [authenticate] }, async (request, reply) => {
        return reply.send(await symptomService.getSymptomsByVisit(request.params.visitId));
    });
}
