import { query } from '../../db/pool.js';
import { AppError } from '../../utils/errors.js';
import { generateDispositionTriageWithOpenAI } from '../ai/services/disposition-triage.service.js';
import type { CreateVisitInput, CompleteVisitInput } from './visits.schema.js';

function truncateText(text: string | null | undefined, max: number): string {
    if (!text) return '';
    if (text.length <= max) return text;
    return `${text.slice(0, max)}…`;
}

function extractExaminationFindingsFromNotes(notes: { note_type: string; content: string }[]): string {
    for (const n of notes) {
        if (n.note_type !== 'soap' || !n.content) continue;
        const m = n.content.match(/Objective:\s*([\s\S]*?)(?=\nAssessment:|\nPlan:|$)/i);
        if (m) return m[1].trim();
    }
    return '';
}

export async function createVisit(input: CreateVisitInput, facilityId: string) {
    const override = input.emergency_override ? true : false;
    let doctorId = input.doctor_id;
    if (!doctorId && input.appointment_id) {
        const { rows: appts } = await query<{ doctor_id: string | null }>(
            'SELECT doctor_id FROM appointments WHERE id = $1',
            [input.appointment_id]
        );
        doctorId = appts[0]?.doctor_id ?? undefined;
    }
    const { rows } = await query(
        `INSERT INTO visits (patient_id, appointment_id, doctor_id, facility_id, chief_complaint, status, emergency_override)
     VALUES ($1, $2, $3, $4, $5, 'registered', $6)
     RETURNING id, patient_id, doctor_id, status, visit_date`,
        [input.patient_id, input.appointment_id, doctorId, facilityId, input.chief_complaint, override]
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
        { rows: referrals },
        { rows: clinicalDisposition }
    ] = await Promise.all([
        query('SELECT * FROM symptoms WHERE visit_id = $1', [id]),
        query('SELECT * FROM vitals WHERE visit_id = $1 ORDER BY recorded_at DESC LIMIT 1', [id]),
        query('SELECT * FROM triage_assessments WHERE visit_id = $1 ORDER BY evaluated_at DESC LIMIT 1', [id]),
        query('SELECT * FROM doctor_notes WHERE visit_id = $1 ORDER BY created_at DESC', [id]),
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
        ),
        query('SELECT * FROM clinical_dispositions WHERE visit_id = $1', [id])
    ]);

    return {
        id: visit.id,
        patient_id: visit.patient_id,
        patient: { mrn: visit.mrn, name: `${visit.first_name} ${visit.last_name}`, age: visit.age_years, gender: visit.gender },
        symptoms, vitals: vitals[0] || null,
        triage: triage[0] || null,
        doctor_notes: notes, prescriptions, referrals,
        history,
        clinical_disposition: clinicalDisposition[0] || null,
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

    // 2. Check for existing 'soap' note for this visit
    const { rows: existing } = await query(
        'SELECT id FROM doctor_notes WHERE visit_id = $1 AND note_type = \'soap\'',
        [visitId]
    );

    const content = `Subjective: ${subjective}\nObjective: ${objective}\nAssessment: ${assessment}\nPlan: ${plan}`;

    if (existing.length > 0) {
        // UPDATE existing
        await query(
            `UPDATE doctor_notes SET content = $1, updated_at = now() WHERE id = $2`,
            [content, existing[0].id]
        );
    } else {
        // INSERT new
        await query(
            `INSERT INTO doctor_notes (visit_id, doctor_id, note_type, content)
             VALUES ($1, $2, 'soap', $3)`,
            [visitId, doctorId, content]
        );
    }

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

export async function saveInitialDisposition(visitId: string, doctorId: string, input: any) {
    const { decisionType, reasonForDecision, specialty, urgencyNote } = input;

    // Check if clinical disposition exists
    const { rows: existing } = await query('SELECT id FROM clinical_dispositions WHERE visit_id = $1', [visitId]);

    if (existing.length > 0) {
        await query(
            `UPDATE clinical_dispositions 
             SET gp_initial_decision = $1, gp_initial_reason = $2, gp_initial_specialty = $3, gp_initial_urgency_note = $4, gp_initial_decision_timestamp = now(), updated_at = now()
             WHERE visit_id = $5`,
            [decisionType, reasonForDecision, specialty || null, urgencyNote || null, visitId]
        );
    } else {
        await query(
            `INSERT INTO clinical_dispositions (visit_id, doctor_id, gp_initial_decision, gp_initial_reason, gp_initial_specialty, gp_initial_urgency_note, gp_initial_decision_timestamp)
             VALUES ($1, $2, $3, $4, $5, $6, now())`,
            [visitId, doctorId, decisionType, reasonForDecision, specialty || null, urgencyNote || null]
        );
    }
    return { success: true };
}

export async function generateAiDispositionSupport(visitId: string) {
    const { rows: cdRows } = await query(
        `SELECT gp_initial_decision, gp_initial_reason, gp_initial_specialty
         FROM clinical_dispositions WHERE visit_id = $1`,
        [visitId]
    );
    if (cdRows.length === 0 || !cdRows[0].gp_initial_decision) {
        throw AppError.unprocessable('Save the initial GP disposition before requesting AI support');
    }

    const { rows: vRows } = await query(
        `SELECT v.id, v.chief_complaint, v.diagnosis, v.patient_id, v.emergency_override,
            p.mrn, p.first_name, p.last_name, p.age_years, p.gender
         FROM visits v
         JOIN patients p ON p.id = v.patient_id
         WHERE v.id = $1`,
        [visitId]
    );
    if (vRows.length === 0) throw AppError.notFound('Visit');
    const visit = vRows[0];

    const [
        { rows: symptoms },
        { rows: vitalsRows },
        { rows: notes },
        { rows: invRows },
        { rows: historyRows },
        { rows: triageRows }
    ] = await Promise.all([
        query(
            `SELECT body_system, symptom_name, severity, duration_value, duration_unit, free_text
             FROM symptoms WHERE visit_id = $1 ORDER BY created_at`,
            [visitId]
        ),
        query('SELECT * FROM vitals WHERE visit_id = $1 ORDER BY recorded_at DESC LIMIT 1', [visitId]),
        query(
            'SELECT id, note_type, content, created_at FROM doctor_notes WHERE visit_id = $1 ORDER BY created_at',
            [visitId]
        ),
        query(
            `SELECT test_name, clinical_indication, urgency, status, result_summary, interpretation, is_abnormal, completed_at
             FROM investigations WHERE visit_id = $1 ORDER BY created_at`,
            [visitId]
        ),
        query(
            `SELECT condition_name, icd10_code, status, notes
             FROM chronic_conditions WHERE patient_id = $1 AND status = 'active'`,
            [visit.patient_id]
        ),
        query(
            `SELECT final_priority, composite_score, red_flags_fired, suggested_specialty, matched_rules,
                    override_priority, override_reason, evaluated_at
             FROM triage_assessments WHERE visit_id = $1 ORDER BY evaluated_at DESC LIMIT 1`,
            [visitId]
        )
    ]);

    const vitals = vitalsRows[0] || null;
    const examination_findings = extractExaminationFindingsFromNotes(notes as { note_type: string; content: string }[]);

    const structuredInput: Record<string, unknown> = {
        patient: {
            mrn: visit.mrn,
            age_years: visit.age_years,
            gender: visit.gender,
            display_name: `${visit.first_name} ${visit.last_name}`.trim()
        },
        chief_complaint: visit.chief_complaint,
        visit_diagnosis_field: visit.diagnosis,
        emergency_override: visit.emergency_override,
        gp_initial_decision: cdRows[0].gp_initial_decision,
        gp_initial_reason: cdRows[0].gp_initial_reason,
        gp_initial_specialty: cdRows[0].gp_initial_specialty,
        symptoms,
        vitals,
        chronic_conditions_history: historyRows,
        examination_findings,
        doctor_notes: (notes as { note_type: string; content: string }[]).map((n) => ({
            note_type: n.note_type,
            content: truncateText(n.content, 8000)
        })),
        investigations: invRows,
        triage_assessment: triageRows[0] || null
    };

    const ai = await generateDispositionTriageWithOpenAI(structuredInput);

    const upd = await query(
        `UPDATE clinical_dispositions SET
            ai_decision = $1,
            ai_reasoning = $2,
            ai_red_flags = $3::jsonb,
            ai_specialty = $4,
            ai_confidence = $5,
            ai_generated_at = now(),
            ai_raw_json = $6::jsonb,
            updated_at = now()
         WHERE visit_id = $7`,
        [
            ai.recommended_decision,
            ai.reasoning,
            JSON.stringify(ai.red_flags),
            ai.suggested_specialty || null,
            ai.confidence,
            JSON.stringify(ai.raw_json),
            visitId
        ]
    );
    if (!upd.rowCount) {
        throw AppError.notFound('Clinical disposition');
    }

    return {
        recommended_decision: ai.recommended_decision,
        reasoning: ai.reasoning,
        red_flags: ai.red_flags,
        suggested_specialty: ai.suggested_specialty,
        confidence: ai.confidence
    };
}

export async function saveFinalDisposition(visitId: string, input: { changedAfterAi: boolean; changeReason?: string; finalDecision?: any }) {
    const { rows } = await query(
        `SELECT id, gp_initial_decision FROM clinical_dispositions WHERE visit_id = $1`,
        [visitId]
    );
    if (rows.length === 0) throw AppError.notFound('Clinical disposition not found for visit');
    if (!rows[0].gp_initial_decision) throw AppError.unprocessable('Save initial disposition before final decision');

    if (!input.changedAfterAi) {
        await query(
            `UPDATE clinical_dispositions SET
                gp_final_decision = gp_initial_decision,
                gp_final_reason = gp_initial_reason,
                gp_final_specialty = gp_initial_specialty,
                gp_changed_after_ai = false,
                gp_change_reason = NULL,
                gp_final_decision_timestamp = now(),
                updated_at = now()
             WHERE visit_id = $1`,
            [visitId]
        );
    } else {
        const fd = input.finalDecision!;
        await query(
            `UPDATE clinical_dispositions SET
                gp_final_decision = $1,
                gp_final_reason = $2,
                gp_final_specialty = $3,
                gp_changed_after_ai = true,
                gp_change_reason = $4,
                referral_summary = COALESCE($5, referral_summary),
                gp_final_decision_timestamp = now(),
                updated_at = now()
             WHERE visit_id = $6`,
            [
                fd.decisionType,
                fd.reasonForDecision,
                fd.specialty || null,
                input.changeReason!.trim(),
                fd.referralSummary?.trim() || null,
                visitId
            ]
        );
    }

    const { rows: out } = await query(
        `SELECT gp_final_decision, gp_final_reason, gp_final_specialty, gp_changed_after_ai, gp_change_reason, gp_final_decision_timestamp
         FROM clinical_dispositions WHERE visit_id = $1`,
        [visitId]
    );
    const r = out[0];
    return {
        success: true,
        final_decision: {
            decisionType: r.gp_final_decision,
            reasonForDecision: r.gp_final_reason,
            specialty: r.gp_final_specialty
        },
        changed_after_ai: r.gp_changed_after_ai,
        change_reason: r.gp_change_reason,
        gp_final_decision_timestamp: r.gp_final_decision_timestamp
    };
}

export async function saveVisitSpecialistFeedback(
    visitId: string,
    input: { referralCorrect: boolean; emergencyCorrect: boolean; comments?: string }
) {
    const { rows: v } = await query('SELECT id FROM visits WHERE id = $1', [visitId]);
    if (v.length === 0) throw AppError.notFound('Visit');

    const upd = await query(
        `UPDATE clinical_dispositions SET
            specialist_referral_correct = $1,
            specialist_emergency_correct = $2,
            specialist_comments = $3,
            specialist_reviewed_at = now(),
            specialist_feedback_status = 'completed',
            updated_at = now()
         WHERE visit_id = $4`,
        [input.referralCorrect, input.emergencyCorrect, input.comments?.trim() || null, visitId]
    );
    if (!upd.rowCount) throw AppError.unprocessable('No clinical disposition for this visit; disposition feedback cannot be saved');

    return {
        success: true,
        referral_correct: input.referralCorrect,
        emergency_correct: input.emergencyCorrect,
        comments: input.comments?.trim() || null
    };
}
