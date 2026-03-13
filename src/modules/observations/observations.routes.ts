import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../utils/validate.js';
import { query } from '../../db/pool.js';
import {
    createObservationRecordSchema,
    updateObservationOutcomeSchema,
    createAdministeredTreatmentSchema,
    createMonitoringInstructionSchema
} from './observations.schema.js';

export async function observationRoutes(app: FastifyInstance) {
    // 1. Manage Retention Status (Upsert)
    app.post('/observations', { preHandler: [authenticate, requireRole('bhu_doctor', 'admin')] }, async (request, reply) => {
        const body = validateBody(createObservationRecordSchema, request.body);
        const { rows } = await query(
            `INSERT INTO observation_records (visit_id, patient_id, doctor_id, retention_type, reason_for_retention, estimated_duration_minutes, reassessment_at)
             SELECT $1, patient_id, $3, $2, $4, $5, $6 FROM visits WHERE id = $1
             ON CONFLICT (visit_id) DO UPDATE SET
                retention_type = EXCLUDED.retention_type,
                reason_for_retention = EXCLUDED.reason_for_retention,
                estimated_duration_minutes = EXCLUDED.estimated_duration_minutes,
                reassessment_at = EXCLUDED.reassessment_at,
                updated_at = now()
             RETURNING *`,
            [body.visit_id, body.retention_type, request.currentUser!.sub, body.reason_for_retention, body.estimated_duration_minutes, body.reassessment_at]
        );
        return reply.status(201).send(rows[0]);
    });

    // 2. Update Outcome
    app.patch('/observations/visit/:visitId/outcome', { preHandler: [authenticate, requireRole('bhu_doctor', 'admin')] }, async (request, reply) => {
        const { visitId } = request.params as { visitId: string };
        const body = validateBody(updateObservationOutcomeSchema, request.body);
        const { rows } = await query(
            `UPDATE observation_records SET outcome = $1, outcome_notes = $2, updated_at = now() WHERE visit_id = $3 RETURNING *`,
            [body.outcome, body.outcome_notes, visitId]
        );
        return reply.send(rows[0]);
    });

    // 3. Get Full Observation Context for a Visit
    app.get('/observations/visit/:visitId', { preHandler: [authenticate] }, async (request, reply) => {
        const { visitId } = request.params as { visitId: string };

        const [record, treatments, monitoring] = await Promise.all([
            query('SELECT * FROM observation_records WHERE visit_id = $1', [visitId]),
            query('SELECT * FROM administered_treatments WHERE visit_id = $1 ORDER BY administered_at DESC', [visitId]),
            query('SELECT * FROM monitoring_instructions WHERE visit_id = $1 ORDER BY created_at DESC', [visitId])
        ]);

        return reply.send({
            record: record.rows[0] || null,
            treatments: treatments.rows,
            monitoring: monitoring.rows
        });
    });

    // 4. Record Administered Treatment
    app.post('/observations/treatments', { preHandler: [authenticate, requireRole('bhu_doctor', 'admin')] }, async (request, reply) => {
        const body = validateBody(createAdministeredTreatmentSchema, request.body);
        const { rows } = await query(
            `INSERT INTO administered_treatments (visit_id, observation_id, treatment_name, dosage, route, administered_by_name, notes, created_by)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING *`,
            [body.visit_id, body.observation_id, body.treatment_name, body.dosage, body.route, body.administered_by_name, body.notes, request.currentUser!.sub]
        );
        return reply.status(201).send(rows[0]);
    });

    // 5. Register Monitoring Instruction
    app.post('/observations/monitoring', { preHandler: [authenticate, requireRole('bhu_doctor', 'admin')] }, async (request, reply) => {
        const body = validateBody(createMonitoringInstructionSchema, request.body);
        const { rows } = await query(
            `INSERT INTO monitoring_instructions (visit_id, observation_id, parameter, frequency_minutes, instruction_notes)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING *`,
            [body.visit_id, body.observation_id, body.parameter, body.frequency_minutes, body.instruction_notes]
        );
        return reply.status(201).send(rows[0]);
    });
}
