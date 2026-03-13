import { query } from '../../db/pool.js';
import { AppError } from '../../utils/errors.js';
import type { CreateVisitInput, CompleteVisitInput } from './visits.schema.js';

export async function createVisit(input: CreateVisitInput, facilityId: string) {
    const override = input.emergency_override ? true : false;
    const { rows } = await query(
        `INSERT INTO visits (patient_id, appointment_id, doctor_id, facility_id, chief_complaint, status, emergency_override)
     VALUES ($1, $2, $3, $4, $5, 'registered', $6)
     RETURNING id, patient_id, doctor_id, status, visit_date`,
        [input.patient_id, input.appointment_id, input.doctor_id, facilityId, input.chief_complaint, override]
    );
    return rows[0];
}

export async function getVisitConsolidated(id: string) {
    const { rows } = await query(
        `SELECT v.id, v.patient_id, v.doctor_id, v.status, v.visit_date, v.chief_complaint,
            v.diagnosis, v.icd10_code, v.outcome, v.emergency_override,
            p.mrn, p.first_name, p.last_name, p.age_years, p.gender
     FROM visits v JOIN patients p ON p.id = v.patient_id WHERE v.id = $1`,
        [id]
    );
    if (rows.length === 0) throw AppError.notFound('Visit');
    const visit = rows[0];

    const [
        { rows: symptoms },
        { rows: vitals },
        { rows: triage },
        { rows: notes },
        { rows: prescriptions },
        { rows: history },
        { rows: referrals }
    ] = await Promise.all([
        query('SELECT * FROM symptoms WHERE visit_id = $1', [id]),
        query('SELECT * FROM vitals WHERE visit_id = $1 ORDER BY recorded_at DESC LIMIT 1', [id]),
        query('SELECT * FROM triage_assessments WHERE visit_id = $1 ORDER BY evaluated_at DESC LIMIT 1', [id]),
        query('SELECT * FROM doctor_notes WHERE visit_id = $1 ORDER BY created_at', [id]),
        query(`
            SELECT rx.*, 
                (SELECT json_agg(pi.*) FROM prescription_items pi WHERE pi.prescription_id = rx.id) as items
            FROM prescriptions rx WHERE rx.visit_id = $1
        `, [id]),
        query('SELECT * FROM chronic_conditions WHERE patient_id = $1 AND status = \'active\'', [visit.patient_id]),
        query(
            `SELECT r.*, rd.name as dept_name, rf.name as facility_name
         FROM referrals r
         JOIN facility_departments fd ON fd.id = r.target_facility_department_id
         JOIN referral_departments rd ON rd.id = fd.department_id
         JOIN referral_facilities rf ON rf.id = fd.facility_id
         WHERE r.visit_id = $1`,
            [id]
        )
    ]);

    return {
        id: visit.id,
        patient_id: visit.patient_id,
        patient: { mrn: visit.mrn, name: `${visit.first_name} ${visit.last_name}`, age: visit.age_years, gender: visit.gender },
        symptoms, vitals: vitals[0] || null,
        triage: triage[0] || null,
        doctor_notes: notes, prescriptions, referrals,
        history,
        status: visit.status, chief_complaint: visit.chief_complaint,
        diagnosis: visit.diagnosis, icd10_code: visit.icd10_code,
        emergency_override: visit.emergency_override
    };
}

export async function completeVisit(id: string, input: CompleteVisitInput) {
    await query(
        `UPDATE visits SET status = 'closed', outcome = $1, diagnosis = $2, icd10_code = $3,
     completed_at = now(), updated_at = now() WHERE id = $4`,
        [input.outcome, input.diagnosis, input.icd10_code, id]
    );
    return { id, status: 'closed', completed_at: new Date().toISOString() };
}

export async function updateVisitStatus(id: string, status: string, doctorId?: string) {
    if (doctorId) {
        await query(`UPDATE visits SET status = $1::visit_status, doctor_id = $2, updated_at = now() WHERE id = $3`, [status, doctorId, id]);
    } else {
        await query(`UPDATE visits SET status = $1::visit_status, updated_at = now() WHERE id = $2`, [status, id]);
    }
    return { id, status, updated_at: new Date().toISOString() };
}

export async function getReceptionDashboard(facilityId: string, dateStr: string) {
    // Recent registrations today
    const { rows: recentRegistrations } = await query(
        `SELECT v.id, p.first_name || ' ' || p.last_name as name, p.mrn, p.age_years::text || p.gender::text as age, 'Walk-in' as type 
         FROM visits v 
         JOIN patients p ON p.id = v.patient_id 
         WHERE v.facility_id = $1 AND DATE(v.visit_date) = $2 AND p.is_active = true
         ORDER BY v.visit_date DESC LIMIT 5`,
        [facilityId, dateStr]
    );

    // Upcoming appointments today
    const { rows: upcomingAppointments } = await query(
        `SELECT a.id, p.first_name || ' ' || p.last_name as name, a.time_slot_start as time, a.type as reason 
         FROM appointments a 
         JOIN patients p ON p.id = a.patient_id 
         WHERE a.facility_id = $1 AND a.appointment_date = $2 AND a.status IN ('scheduled', 'checked_in') AND p.is_active = true
         ORDER BY a.time_slot_start ASC LIMIT 5`,
        [facilityId, dateStr]
    );

    // Stats
    const { rows: statsData } = await query(
        `SELECT 
            (SELECT COUNT(*) FROM visits v JOIN patients p ON p.id = v.patient_id WHERE v.facility_id = $1 AND DATE(v.visit_date) = $2 AND p.is_active = true) as walkins_today,
            (SELECT COUNT(*) FROM visits v JOIN patients p ON p.id = v.patient_id WHERE v.facility_id = $1 AND v.status IN ('registered', 'intake_in_progress') AND p.is_active = true) as pending_triage,
            (SELECT COUNT(*) FROM appointments a JOIN patients p ON p.id = a.patient_id WHERE a.facility_id = $1 AND a.appointment_date = $2 AND a.status IN ('scheduled', 'checked_in') AND p.is_active = true) as scheduled_appointments
        `,
        [facilityId, dateStr]
    );

    const s = statsData[0] || {};
    return {
        recentRegistrations,
        upcomingAppointments,
        stats: {
            walkinsToday: parseInt(s.walkins_today || '0', 10),
            pendingTriage: parseInt(s.pending_triage || '0', 10),
            scheduledAppointments: parseInt(s.scheduled_appointments || '0', 10)
        }
    };
}

export async function saveSoapNote(visitId: string, input: any, doctorId: string) {
    const { subjective, objective, assessment, plan, icd10_code } = input;

    // 1. Update visit metadata
    await query(
        `UPDATE visits SET diagnosis = $1, icd10_code = $2, updated_at = now() WHERE id = $3`,
        [assessment, icd10_code, visitId]
    );

    // 2. Insert into notes (formatted as SOAP)
    const content = `Subjective: ${subjective}\nObjective: ${objective}\nAssessment: ${assessment}\nPlan: ${plan}`;
    await query(
        `INSERT INTO doctor_notes (visit_id, doctor_id, note_type, content)
         VALUES ($1, $2, 'soap', $3)`,
        [visitId, doctorId, content]
    );

    return { success: true };
}

export async function savePrescription(visitId: string, input: any, doctorId: string) {
    const { medications, notes } = input;

    // 1. Get patient_id and facility_id from visit
    const { rows: vRows } = await query('SELECT patient_id, facility_id FROM visits WHERE id = $1', [visitId]);
    if (vRows.length === 0) throw AppError.notFound('Visit');
    const { patient_id: patientId, facility_id: facilityId } = vRows[0];

    // 2. Create prescription container
    const { rows: rxRows } = await query(
        `INSERT INTO prescriptions (visit_id, patient_id, doctor_id, notes, is_finalized, finalized_at)
         VALUES ($1, $2, $3, $4, true, now())
         RETURNING id`,
        [visitId, patientId, doctorId, notes]
    );
    const rxId = rxRows[0].id;

    // 3. Add items
    for (const med of medications) {
        if (!med.name) continue;

        const { rows: itemRows } = await query(
            `INSERT INTO prescription_items (
                prescription_id, medicine_id, medication_name, generic_name, 
                strength, dosage_form, dosage, frequency, 
                duration_value, duration_unit, quantity, route, 
                instructions, is_in_house, administered_at
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
            RETURNING id`,
            [
                rxId, med.medicine_id || null, med.name, med.generic_name || null,
                med.strength || null, med.dosage_form || null, med.dosage || '', med.freq || '',
                med.duration_value || 5, med.duration_unit || 'days', med.quantity || null, med.route || 'oral',
                med.instructions || null, med.is_in_house || false,
                med.is_in_house ? new Date() : null
            ]
        );

        // 4. If in-house, also record in observation treatments
        if (med.is_in_house) {
            // Find active observation record for this visit if it exists
            const { rows: obsRows } = await query(
                'SELECT id FROM observation_records WHERE visit_id = $1 ORDER BY created_at DESC LIMIT 1',
                [visitId]
            );
            const observationId = obsRows[0]?.id || null;

            await query(
                `INSERT INTO administered_treatments (
                    visit_id, observation_id, treatment_name, dosage, route, 
                    administered_at, administered_by_name, notes, created_by
                )
                VALUES ($1, $2, $3, $4, $5, now(), $6, $7, $8)`,
                [
                    visitId, observationId, med.name, med.dosage || med.strength, med.route || 'oral',
                    'System (Prescription)', med.instructions || 'In-house administration', doctorId
                ]
            );
        }
    }

    return { success: true, prescription_id: rxId };
}

export async function getPrescriptionItems(prescriptionId: string) {
    const { rows } = await query(
        `SELECT * FROM prescription_items WHERE prescription_id = $1 ORDER BY sort_order ASC, created_at ASC`,
        [prescriptionId]
    );
    return { rows };
}
