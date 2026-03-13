import pg from 'pg';
import { query } from '../../db/pool.js';

/**
 * Build an immutable handoff summary snapshot from current visit data.
 */
export async function buildHandoffSummary(
    visitId: string,
    referralId: string,
    urgency: string,
    reason: string,
    doctorId: string,
    pregnancyContext?: string,
    responseToTreatment?: string,
    dbClient?: pg.PoolClient
) {
    const runQuery = async (text: string, params: any[]) => {
        if (dbClient) return dbClient.query(text, params);
        return query(text, params);
    };
    // Gather all data
    const { rows: visitData } = await runQuery(
        `SELECT v.chief_complaint, v.diagnosis, v.icd10_code,
            p.first_name || ' ' || p.last_name as patient_name,
            p.cnic as patient_cnic, p.age_years as patient_age,
            p.gender as patient_gender, p.phone as patient_phone,
            sp.full_name as doctor_name,
            f.name as facility_name, f.code as facility_code
     FROM visits v
     JOIN patients p ON p.id = v.patient_id
     JOIN users u ON u.id = $2
     LEFT JOIN staff_profiles sp ON sp.user_id = u.id
     LEFT JOIN facilities f ON f.id = v.facility_id
     WHERE v.id = $1`,
        [visitId, doctorId]
    );
    const v = visitData[0];

    const { rows: symptoms } = await runQuery(
        'SELECT body_system, symptom_name as symptom, severity, duration_value, duration_unit FROM symptoms WHERE visit_id = $1',
        [visitId]
    );

    const { rows: vitals } = await runQuery(
        'SELECT systolic_bp, diastolic_bp, heart_rate, temperature_celsius, spo2_percent, respiratory_rate FROM vitals WHERE visit_id = $1 ORDER BY recorded_at DESC LIMIT 1',
        [visitId]
    );

    const { rows: conditions } = await runQuery(
        `SELECT condition_name, icd10_code, status FROM chronic_conditions
     WHERE patient_id = (SELECT patient_id FROM visits WHERE id = $1) AND status = 'active'`,
        [visitId]
    );

    const { rows: allergies } = await runQuery(
        `SELECT allergen, severity FROM allergies
     WHERE patient_id = (SELECT patient_id FROM visits WHERE id = $1)`,
        [visitId]
    );

    const { rows: triage } = await runQuery(
        'SELECT final_priority, matched_rules FROM triage_assessments WHERE visit_id = $1 ORDER BY evaluated_at DESC LIMIT 1',
        [visitId]
    );

    const { rows: notes } = await runQuery(
        'SELECT content FROM doctor_notes WHERE visit_id = $1 ORDER BY created_at DESC LIMIT 1',
        [visitId]
    );

    const { rows: rxItems } = await runQuery(
        `SELECT pi.medication_name, pi.dosage, pi.frequency, pi.strength, 
                pi.dosage_form, pi.route, pi.instructions, pi.duration_value, pi.duration_unit
     FROM prescription_items pi
     JOIN prescriptions rx ON rx.id = pi.prescription_id
     WHERE rx.visit_id = $1`,
        [visitId]
    );

    const { rows: investigations } = await runQuery(
        'SELECT test_name, clinical_indication, urgency, status, result_summary, is_abnormal, interpretation, completed_at FROM investigations WHERE visit_id = $1',
        [visitId]
    );

    const { rows: observation } = await runQuery(
        'SELECT retention_type, reason_for_retention, outcome, outcome_notes FROM observation_records WHERE visit_id = $1',
        [visitId]
    );

    const { rows: treatments } = await runQuery(
        'SELECT treatment_name, dosage, route, administered_at, administered_by_name FROM administered_treatments WHERE visit_id = $1 ORDER BY administered_at DESC',
        [visitId]
    );

    await runQuery(
        `INSERT INTO referral_handoff_summaries
     (referral_id, patient_name, patient_cnic, patient_age, patient_gender, patient_phone,
      chief_complaint, symptoms_snapshot, chronic_conditions_snapshot, allergies_snapshot,
      vitals_snapshot, triage_priority, triage_matched_rules, doctor_notes_snapshot,
      diagnosis, icd10_code, medications_given, investigations_snapshot, observation_snapshot, referral_reason, referral_urgency,
      referring_doctor_name, referring_facility_name, referring_facility_code, pregnancy_context, response_to_treatment)
     VALUES ($1,$2,$3,$4,$5::gender_type,$6,$7,$8,$9,$10,$11,$12::triage_priority,$13,$14,$15,$16,$17,$18,$19,$20,$21::referral_urgency,$22,$23,$24,$25,$26)`,
        [
            referralId, v.patient_name, v.patient_cnic, v.patient_age, v.patient_gender, v.patient_phone,
            v.chief_complaint, JSON.stringify(symptoms), JSON.stringify(conditions), JSON.stringify(allergies),
            JSON.stringify(vitals[0] || {}), triage[0]?.final_priority || 'P4_routine',
            JSON.stringify(triage[0]?.matched_rules || []), notes[0]?.content || null,
            v.diagnosis, v.icd10_code, JSON.stringify(rxItems), JSON.stringify(investigations),
            JSON.stringify({ record: observation[0] || null, treatments }), reason, urgency,
            v.doctor_name || 'Unknown', v.facility_name || 'Unknown', v.facility_code || 'UNK',
            pregnancyContext || null, responseToTreatment || null
        ]
    );
}
