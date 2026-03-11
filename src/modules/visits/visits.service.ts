import { query } from '../../db/pool.js';
import { AppError } from '../../utils/errors.js';
import type { CreateVisitInput, CompleteVisitInput } from './visits.schema.js';

export async function createVisit(input: CreateVisitInput, facilityId: string) {
    const { rows } = await query(
        `INSERT INTO visits (patient_id, appointment_id, doctor_id, facility_id, chief_complaint, status)
     VALUES ($1, $2, $3, $4, $5, 'waiting')
     RETURNING id, patient_id, doctor_id, status, visit_date`,
        [input.patient_id, input.appointment_id, input.doctor_id, facilityId, input.chief_complaint]
    );
    return rows[0];
}

export async function getVisitConsolidated(id: string) {
    const { rows } = await query(
        `SELECT v.id, v.patient_id, v.doctor_id, v.status, v.visit_date, v.chief_complaint,
            v.diagnosis, v.icd10_code, v.outcome,
            p.mrn, p.first_name, p.last_name, p.age_years, p.gender
     FROM visits v JOIN patients p ON p.id = v.patient_id WHERE v.id = $1`,
        [id]
    );
    if (rows.length === 0) throw AppError.notFound('Visit');
    const visit = rows[0];

    const { rows: symptoms } = await query('SELECT * FROM symptoms WHERE visit_id = $1', [id]);
    const { rows: vitals } = await query('SELECT * FROM vitals WHERE visit_id = $1 ORDER BY recorded_at DESC LIMIT 1', [id]);
    const { rows: triage } = await query('SELECT * FROM triage_assessments WHERE visit_id = $1 ORDER BY evaluated_at DESC LIMIT 1', [id]);
    const { rows: notes } = await query('SELECT * FROM doctor_notes WHERE visit_id = $1 ORDER BY created_at', [id]);
    const { rows: prescriptions } = await query('SELECT * FROM prescriptions WHERE visit_id = $1', [id]);
    const { rows: referrals } = await query(
        `SELECT r.*, rd.name as dept_name, rf.name as facility_name
     FROM referrals r
     JOIN facility_departments fd ON fd.id = r.target_facility_department_id
     JOIN referral_departments rd ON rd.id = fd.department_id
     JOIN referral_facilities rf ON rf.id = fd.facility_id
     WHERE r.visit_id = $1`,
        [id]
    );

    return {
        id: visit.id,
        patient: { mrn: visit.mrn, name: `${visit.first_name} ${visit.last_name}`, age: visit.age_years, gender: visit.gender },
        symptoms, vitals: vitals[0] || null,
        triage: triage[0] || null,
        doctor_notes: notes, prescriptions, referrals,
        status: visit.status, chief_complaint: visit.chief_complaint,
        diagnosis: visit.diagnosis, icd10_code: visit.icd10_code,
    };
}

export async function completeVisit(id: string, input: CompleteVisitInput) {
    await query(
        `UPDATE visits SET status = 'completed', outcome = $1, diagnosis = $2, icd10_code = $3,
     completed_at = now(), updated_at = now() WHERE id = $4`,
        [input.outcome, input.diagnosis, input.icd10_code, id]
    );
    return { id, status: 'completed', completed_at: new Date().toISOString() };
}
