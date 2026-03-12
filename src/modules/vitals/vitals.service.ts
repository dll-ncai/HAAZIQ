import { query } from '../../db/pool.js';
import type { RecordVitalsInput } from './vitals.schema.js';

interface AbnormalFlags { [key: string]: string }

export function detectAbnormals(input: RecordVitalsInput, ageYears = 30): { is_abnormal: boolean; abnormal_flags: AbnormalFlags } {
    const flags: AbnormalFlags = {};

    if (input.systolic_bp !== undefined) {
        if (input.systolic_bp >= 180 || input.systolic_bp < 80) flags.systolic_bp = 'critical';
        else if (input.systolic_bp >= 140 || input.systolic_bp < 90) flags.systolic_bp = 'high';
    }
    if (input.diastolic_bp !== undefined) {
        if (input.diastolic_bp >= 120) flags.diastolic_bp = 'critical';
        else if (input.diastolic_bp >= 90) flags.diastolic_bp = 'high';
    }
    if (input.heart_rate !== undefined) {
        if (input.heart_rate > 130 || input.heart_rate < 40) flags.heart_rate = 'critical';
        else if (input.heart_rate > 100 || input.heart_rate < 60) flags.heart_rate = input.heart_rate > 100 ? 'high' : 'low';
    }
    if (input.temperature_celsius !== undefined) {
        if (input.temperature_celsius >= 39.5 || input.temperature_celsius < 35.0) flags.temperature_celsius = 'critical';
        else if (input.temperature_celsius >= 37.5) flags.temperature_celsius = 'high';
        else if (input.temperature_celsius < 36.1) flags.temperature_celsius = 'low';
    }
    if (input.spo2_percent !== undefined) {
        if (input.spo2_percent < 90) flags.spo2_percent = 'critical';
        else if (input.spo2_percent < 96) flags.spo2_percent = 'low';
    }
    if (input.respiratory_rate !== undefined) {
        if (input.respiratory_rate > 30 || input.respiratory_rate < 8) flags.respiratory_rate = 'critical';
        else if (input.respiratory_rate > 20 || input.respiratory_rate < 12) flags.respiratory_rate = input.respiratory_rate > 20 ? 'high' : 'low';
    }

    return { is_abnormal: Object.keys(flags).length > 0, abnormal_flags: flags };
}

export async function recordVitals(visitId: string, patientId: string, input: RecordVitalsInput, recordedBy: string) {
    const { is_abnormal, abnormal_flags } = detectAbnormals(input);

    const { rows } = await query(
        `INSERT INTO vitals (visit_id, patient_id, systolic_bp, diastolic_bp, heart_rate,
                         temperature_celsius, spo2_percent, weight_kg, respiratory_rate,
                         pain_score, is_abnormal, abnormal_flags, recorded_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
     RETURNING id, visit_id, systolic_bp, diastolic_bp, heart_rate, temperature_celsius,
               spo2_percent, weight_kg, respiratory_rate, pain_score, is_abnormal, abnormal_flags`,
        [visitId, patientId, input.systolic_bp, input.diastolic_bp, input.heart_rate,
            input.temperature_celsius, input.spo2_percent, input.weight_kg, input.respiratory_rate,
            input.pain_score, is_abnormal, JSON.stringify(abnormal_flags), recordedBy]
    );

    return rows[0];
}
