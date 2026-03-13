import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../utils/validate.js';
import { query } from '../../db/pool.js';
import { createInvestigationSchema, updateInvestigationResultSchema } from './investigations.schema.js';

export async function investigationRoutes(app: FastifyInstance) {
    // Create new investigation orders
    app.post('/investigations', { preHandler: [authenticate, requireRole('bhu_doctor', 'admin')] }, async (request, reply) => {
        const body = validateBody(createInvestigationSchema, request.body);

        // Fetch patient_id from visit
        const { rows: visits } = await query('SELECT patient_id FROM visits WHERE id = $1', [body.visit_id]);
        if (visits.length === 0) throw new Error("Visit not found");

        const patientId = visits[0].patient_id;
        const doctorId = request.currentUser!.sub;

        const { rows } = await query(
            `INSERT INTO investigations (visit_id, patient_id, doctor_id, test_name, clinical_indication, urgency, status)
             VALUES ($1, $2, $3, $4, $5, $6, 'ordered')
             RETURNING *`,
            [body.visit_id, patientId, doctorId, body.test_name, body.clinical_indication, body.urgency]
        );

        return reply.status(201).send(rows[0]);
    });

    // Retrieve all investigations for a specific visit
    app.get('/investigations/visit/:id', { preHandler: [authenticate] }, async (request, reply) => {
        const { id } = request.params as { id: string };
        const { rows } = await query(
            'SELECT * FROM investigations WHERE visit_id = $1 ORDER BY ordered_at DESC',
            [id]
        );
        return reply.send(rows);
    });

    // Update status and record interpretations
    app.patch('/investigations/:id', { preHandler: [authenticate, requireRole('bhu_doctor', 'admin')] }, async (request, reply) => {
        const { id } = request.params as { id: string };
        const body = validateBody(updateInvestigationResultSchema, request.body);

        const setClause = Object.keys(body)
            .map((key, index) => `${key} = $${index + 2}`)
            .join(', ');

        const { rows } = await query(
            `UPDATE investigations 
             SET ${setClause}, updated_at = now() 
             WHERE id = $1 
             RETURNING *`,
            [id, ...Object.values(body)]
        );

        if (rows.length === 0) throw new Error("Investigation not found");

        return reply.send(rows[0]);
    });
}
