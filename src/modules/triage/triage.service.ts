import { query } from '../../db/pool.js';
import { evaluateTriage } from './triage.engine.js';
import { AppError } from '../../utils/errors.js';
import type { TriageInput, TriageOutput } from '../../types/models.js';
import type { TriageOverrideInput } from './triage.schema.js';
import { SeverityLevel } from '../../types/enums.js';
import type { BodySystem } from '../../types/enums.js';

function normalizeDurationToHours(value: number | null, unit: string | null): number {
    if (!value || !unit) return 0;
    switch (unit) {
        case 'minutes': return value / 60;
        case 'hours': return value;
        case 'days': return value * 24;
        case 'weeks': return value * 168;
        case 'months': return value * 720;
        default: return 0;
    }
}

export async function runTriage(visitId: string): Promise<TriageOutput & { id: string }> {
    // Gather visit data
    const { rows: visitRows } = await query(
        `SELECT v.id, v.patient_id, v.is_pregnant, p.age_years, p.gender, p.date_of_birth
     FROM visits v JOIN patients p ON p.id = v.patient_id WHERE v.id = $1`,
        [visitId]
    );
    if (visitRows.length === 0) throw AppError.notFound('Visit');
    const visit = visitRows[0];

    const { rows: symptoms } = await query(
        'SELECT body_system, symptom_name, severity, duration_value, duration_unit FROM symptoms WHERE visit_id = $1',
        [visitId]
    );

    const { rows: vitals } = await query(
        'SELECT systolic_bp, diastolic_bp, heart_rate, temperature_celsius, spo2_percent, respiratory_rate, pain_score FROM vitals WHERE visit_id = $1 ORDER BY recorded_at DESC LIMIT 1',
        [visitId]
    );

    const { rows: conditions } = await query(
        `SELECT condition_name FROM chronic_conditions WHERE patient_id = $1 AND status = 'active'`,
        [visit.patient_id]
    );

    const v = vitals[0] || {};
    const ageYears = visit.age_years || (visit.date_of_birth ? Math.floor((Date.now() - new Date(visit.date_of_birth).getTime()) / 31557600000) : 30);

    const input: TriageInput = {
        age_years: ageYears,
        sex: visit.gender,
        is_pregnant: visit.is_pregnant || false,
        gestational_weeks: null,
        chronic_conditions: conditions.map((c: any) => c.condition_name.toLowerCase()),
        systolic_bp: v.systolic_bp || 120,
        diastolic_bp: v.diastolic_bp || 80,
        heart_rate: v.heart_rate || 80,
        temperature_c: parseFloat(v.temperature_celsius) || 37.0,
        spo2_percent: parseFloat(v.spo2_percent) || 98,
        respiratory_rate: v.respiratory_rate || 16,
        symptoms: symptoms.map((s: any) => ({
            body_system: s.body_system as BodySystem,
            name: s.symptom_name,
            severity: s.severity as SeverityLevel,
            duration_hours: normalizeDurationToHours(s.duration_value, s.duration_unit),
        })),
        pain_score: v.pain_score || 0,
        red_flags: [],
    };

    const result = evaluateTriage(input);

    // Store assessment
    const { rows: assessmentRows } = await query(
        `INSERT INTO triage_assessments (visit_id, patient_id, computed_priority, composite_score,
       vital_score, symptom_score, context_score, matched_rules, red_flags_fired,
       suggested_specialty, routing, final_priority, ai_rationale)
     VALUES ($1,$2,$3::triage_priority,$4,$5,$6,$7,$8,$9,$10,$11,$12::triage_priority, $13)
     RETURNING id`,
        [visitId, visit.patient_id, result.computed_priority, result.composite_score,
            result.vital_score, result.symptom_score, result.context_score,
            JSON.stringify(result.matched_rules), JSON.stringify(result.red_flags_fired),
            result.suggested_specialty, result.routing, result.computed_priority, result.explanation]
    );

    // Update appointment priority
    await query(
        `UPDATE appointments SET priority = $1::triage_priority, updated_at = now()
     WHERE id = (SELECT appointment_id FROM visits WHERE id = $2)`,
        [result.computed_priority, visitId]
    );

    return { ...result, id: assessmentRows[0].id };
}

export async function emergencyScreening(visitId: string, isEmergency: boolean, flags: string[]) {
    const { rows: visitRows } = await query('SELECT patient_id, appointment_id FROM visits WHERE id = $1', [visitId]);
    if (visitRows.length === 0) throw AppError.notFound('Visit');
    const visit = visitRows[0];

    if (isEmergency) {
        // Set emergency override on visit
        await query(`UPDATE visits SET emergency_override = true, status = 'waiting_for_doctor', updated_at = now() WHERE id = $1`, [visitId]);

        // Add triage assessment directly
        await query(
            `INSERT INTO triage_assessments (visit_id, patient_id, computed_priority, final_priority, matched_rules, red_flags_fired)
             VALUES ($1, $2, 'P1_emergency', 'P1_emergency', $3, $4)`,
            [visitId, visit.patient_id, JSON.stringify(['emergency_screener']), JSON.stringify(flags)]
        );

        // Update appointment priority
        if (visit.appointment_id) {
            await query(`UPDATE appointments SET priority = 'P1_emergency', updated_at = now() WHERE id = $1`, [visit.appointment_id]);
        }

        return { emergency: true, status: 'waiting_for_doctor', priority: 'P1_emergency' };
    } else {
        // Just advance to intake_in_progress
        await query(`UPDATE visits SET status = 'intake_in_progress', updated_at = now() WHERE id = $1`, [visitId]);
        return { emergency: false, status: 'intake_in_progress' };
    }
}

export async function overrideTriage(visitId: string, input: TriageOverrideInput, overriddenBy: string) {
    const { rows } = await query(
        `UPDATE triage_assessments SET override_priority = $1::triage_priority, override_reason = $2,
     overridden_by = $3, final_priority = $1::triage_priority WHERE visit_id = $4
     RETURNING id, computed_priority, override_priority, final_priority, override_reason`,
        [input.override_priority, input.override_reason, overriddenBy, visitId]
    );
    if (rows.length === 0) throw AppError.notFound('Triage assessment');
    return rows[0];
}
