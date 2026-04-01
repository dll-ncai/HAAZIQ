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
    app.post('/clinical/intake', { preHandler: [authenticate, requireRole('receptionist', 'bhu_doctor')] }, async (request, reply) => {
        const body = request.body as any;
        const visitId = body.visit_id;

        await query(`UPDATE visits SET chief_complaint = $1, is_pregnant = $2, status = 'intake_in_progress', updated_at = now() WHERE id = $3`,
            [body.chief_complaint, body.is_pregnant || false, visitId]);

        // Clear existing symptoms to prevent duplication on re-save
        await query('DELETE FROM symptoms WHERE visit_id = $1', [visitId]);

        const { rows } = await query('SELECT patient_id FROM visits WHERE id = $1', [visitId]);
        if (rows.length > 0 && body.structured_symptoms && Array.isArray(body.structured_symptoms)) {
            const patientId = rows[0].patient_id;
            const systemMap: Record<string, string> = {
                'cardiovascular': 'cardiovascular',
                'neurological': 'neurological',
                'respiratory': 'respiratory',
                'obstetric': 'obstetric',
                'gastrointestinal': 'gastrointestinal',
                'pediatric': 'pediatric',
                'musculoskeletal': 'musculoskeletal',
                'urological': 'urological',
                'ent': 'ent',
                'psychiatric': 'psychiatric',
                'dermatological': 'dermatological',
                'general': 'general'
            };

            for (const sym of body.structured_symptoms) {
                const rawSystem = (sym.system || 'general').toLowerCase();
                const bodySystem = systemMap[rawSystem] || 'general';
                
                await query(`INSERT INTO symptoms (visit_id, patient_id, body_system, symptom_name, severity, free_text)
                              VALUES ($1, $2, $3, $4, $5, $6)`,
                    [visitId, patientId, bodySystem, sym.name, (sym.severity || 'moderate').toLowerCase(), `Onset: ${sym.onset}`]);
            }
        }
        return reply.status(201).send({ success: true });
    });

    app.post('/clinical/vitals', { preHandler: [authenticate, requireRole('receptionist', 'bhu_doctor')] }, async (request, reply) => {
        const body = validateBody(recordVitalsSchema, request.body);
        const visitId = (request.body as any).visit_id;
        if (!visitId) throw new Error("visit_id required");

        const { rows } = await query('SELECT patient_id FROM visits WHERE id = $1', [visitId]);
        if (rows.length === 0) throw new Error("Visit not found");
        const patientId = rows[0].patient_id;

        const result = await vitalService.recordVitals(visitId, patientId, {
            ...body,
            pain_score: (request.body as any).pain_score
        }, request.currentUser!.sub);

        // Automatically run triage after vitals
        const triageResult = await triageService.runTriage(visitId);

        // Advance state
        const nextState = triageResult.computed_priority === 'P4_routine' ? 'waiting_for_doctor' : 'waiting_for_doctor';
        // Note: For simplicity, both go to waiting_for_doctor, but priority determines queue order
        await query(`UPDATE visits SET status = $1, updated_at = now() WHERE id = $2`, [nextState, visitId]);

        return reply.status(201).send({ ...result, triage: triageResult });
    });

    // Aliased GET /clinical/triage/:visitId
    app.get<{ Params: { id: string } }>('/clinical/triage/:id', { preHandler: [authenticate] }, async (request, reply) => {
        const { rows: triage } = await query(
            'SELECT * FROM triage_assessments WHERE visit_id = $1 ORDER BY evaluated_at DESC LIMIT 1',
            [request.params.id]
        );
        return reply.send({ data: triage[0] || null });
    });

    // Bridge for "Send to Doctor" from queue
    app.patch<{ Params: { id: string } }>('/clinical/appointments/:id/send-to-doctor', { preHandler: [authenticate, requireRole('receptionist', 'admin')] }, async (request, reply) => {
        const appointmentId = request.params.id;
        
        // 1. Check if visit exists
        const { rows: visits } = await query('SELECT id FROM visits WHERE appointment_id = $1 LIMIT 1', [appointmentId]);
        let visitId = visits[0]?.id;

        if (!visitId) {
            // 2. Create visit if missing
            const { rows: appts } = await query('SELECT patient_id, doctor_id, facility_id FROM appointments WHERE id = $1', [appointmentId]);
            if (appts.length === 0) throw new Error("Appointment not found");
            
            const appt = appts[0];
            const { rows: newVisit } = await query(
                `INSERT INTO visits (patient_id, appointment_id, doctor_id, facility_id, status)
                 VALUES ($1, $2, $3, $4, 'waiting_for_doctor')
                 RETURNING id`,
                [appt.patient_id, appointmentId, appt.doctor_id, appt.facility_id]
            );
            visitId = newVisit[0].id;
        } else {
            // 3. Just update status
            await query(`UPDATE visits SET status = 'waiting_for_doctor', updated_at = now() WHERE id = $1`, [visitId]);
        }

        return reply.send({ success: true, visit_id: visitId });
    });
}
