import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../utils/validate.js';
import { recordVitalsSchema } from './vitals.schema.js';
import * as vitalService from './vitals.service.js';
import { query } from '../../db/pool.js';

export async function vitalRoutes(app: FastifyInstance) {
    app.post<{ Params: { visitId: string } }>('/visits/:visitId/vitals', { preHandler: [authenticate, requireRole('receptionist', 'bhu_doctor')] }, async (request, reply) => {
        const body = validateBody(recordVitalsSchema, request.body);
        const { rows } = await query('SELECT patient_id FROM visits WHERE id = $1', [request.params.visitId]);
        const result = await vitalService.recordVitals(request.params.visitId, rows[0].patient_id, body, request.currentUser!.sub);
        return reply.status(201).send(result);
    });
}
