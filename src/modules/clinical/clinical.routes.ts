import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../utils/validate.js';
import { query } from '../../db/pool.js';
import * as vitalService from '../vitals/vitals.service.js';
import * as symptomService from '../symptoms/symptoms.service.js';
import * as triageService from '../triage/triage.service.js';
import { recordVitalsSchema } from '../vitals/vitals.schema.js';
import { createSymptomsSchema } from '../symptoms/symptoms.schema.js';

export async function clinicalRoutes(app: FastifyInstance) {
    // Aliased POST /clinical/vitals -> Bridge to /visits/:id/vitals using appointment_id
    app.post('/clinical/vitals', { preHandler: [authenticate, requireRole('receptionist', 'bhu_doctor')] }, async (request, reply) => {
        const body = validateBody(recordVitalsSchema, request.body);
        const appointmentId = (request.body as any).appointment_id;

        // Find or create a visit for this appointment
        let { rows: visits } = await query('SELECT id, patient_id FROM visits WHERE appointment_id = $1', [appointmentId]);
        let visitId: string;
        let patientId: string;

        if (visits.length === 0) {
            const { rows: appts } = await query('SELECT patient_id, doctor_id, facility_id FROM appointments WHERE id = $1', [appointmentId]);
            if (appts.length === 0) throw new Error('Appointment not found');
            
            const { rows: newVisit } = await query(
                `INSERT INTO visits (appointment_id, patient_id, doctor_id, facility_id, status) 
                 VALUES ($1, $2, $3, $4, 'waiting') RETURNING id`,
                [appointmentId, appts[0].patient_id, appts[0].doctor_id, appts[0].facility_id]
            );
            visitId = newVisit[0].id;
            patientId = appts[0].patient_id;
        } else {
            visitId = visits[0].id;
            patientId = visits[0].patient_id;
        }

        const result = await vitalService.recordVitals(visitId, patientId, body, request.currentUser!.sub);
        // Automatically run triage after vitals
        await triageService.runTriage(visitId);
        
        return reply.status(201).send(result);
    });

    // Aliased GET /clinical/triage/:appointmentId
    app.get<{ Params: { id: string } }>('/clinical/triage/:id', { preHandler: [authenticate] }, async (request, reply) => {
        const { rows } = await query('SELECT id FROM visits WHERE appointment_id = $1', [request.params.id]);
        if (rows.length === 0) throw new Error('No visit found for this appointment');
        
        const { rows: triage } = await query(
            'SELECT * FROM triage_assessments WHERE visit_id = $1 ORDER BY evaluated_at DESC LIMIT 1',
            [rows[0].id]
        );
        return reply.send({ data: triage[0] || null });
    });
}
