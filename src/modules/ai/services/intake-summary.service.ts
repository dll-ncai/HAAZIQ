import { query } from '../../../db/pool.js';
import { aiConfig } from '../ai.config.js';

interface IntakeSummaryResult {
    summary: string;
    key_findings: string[];
    red_flags: string[];
    confidence: number;
    disclaimer: string;
}

/**
 * Mock AI intake summary.
 * Generates a structured clinical summary from visit data.
 */
export async function generateIntakeSummary(visitId: string): Promise<IntakeSummaryResult> {
    const { rows: visit } = await query(
        `SELECT p.first_name, p.last_name, p.age_years, p.gender,
            v.chief_complaint
     FROM visits v JOIN patients p ON p.id = v.patient_id WHERE v.id = $1`,
        [visitId]
    );
    const v = visit[0] || {};

    const { rows: symptoms } = await query(
        'SELECT body_system, symptom_name, severity, duration_value, duration_unit FROM symptoms WHERE visit_id = $1',
        [visitId]
    );

    const { rows: vitals } = await query(
        'SELECT systolic_bp, diastolic_bp, heart_rate, temperature_celsius, spo2_percent, respiratory_rate FROM vitals WHERE visit_id = $1 ORDER BY recorded_at DESC LIMIT 1',
        [visitId]
    );

    const { rows: conditions } = await query(
        `SELECT condition_name FROM chronic_conditions
     WHERE patient_id = (SELECT patient_id FROM visits WHERE id = $1) AND status = 'active'`,
        [visitId]
    );

    const { rows: allergies } = await query(
        `SELECT allergen, severity FROM allergies
     WHERE patient_id = (SELECT patient_id FROM visits WHERE id = $1)`,
        [visitId]
    );

    const vt = vitals[0] || {};
    const symptomList = symptoms.map((s: any) => `${s.severity} ${s.symptom_name} (${s.body_system})`);
    const condList = conditions.map((c: any) => c.condition_name);
    const allergyList = allergies.map((a: any) => `${a.allergen} (${a.severity})`);

    // Build summary
    const ageGender = `${v.age_years || '?'}-year-old ${v.gender || 'patient'}`;
    const pmh = condList.length > 0 ? `Known ${condList.join(', ')}.` : 'No significant past medical history.';
    const allergyText = allergyList.length > 0 ? `Allergies: ${allergyList.join(', ')}.` : 'NKDA.';
    const cc = v.chief_complaint || symptomList[0] || 'undocumented';
    const symptomDesc = symptomList.length > 0 ? `Presenting with ${symptomList.join('; ')}.` : '';
    const vitalDesc = vt.systolic_bp
        ? `Vitals: BP ${vt.systolic_bp}/${vt.diastolic_bp}, HR ${vt.heart_rate}, Temp ${vt.temperature_celsius}°C, SpO₂ ${vt.spo2_percent}%, RR ${vt.respiratory_rate}.`
        : 'Vitals not yet recorded.';

    const summary = `${ageGender} presenting with ${cc}. ${pmh} ${allergyText} ${symptomDesc} ${vitalDesc}`;

    // Red flags
    const redFlags: string[] = [];
    if (vt.systolic_bp >= 180) redFlags.push('Hypertensive crisis');
    if (vt.spo2_percent < 90) redFlags.push('Severe hypoxia');
    if (vt.heart_rate > 130 || vt.heart_rate < 40) redFlags.push('Abnormal heart rate');
    if (symptoms.some((s: any) => s.symptom_name.toLowerCase().includes('chest pain') && s.severity === 'severe'))
        redFlags.push('Severe chest pain — cardiac workup needed');

    // Key findings
    const keyFindings = symptomList.slice(0, 5);
    if (vt.systolic_bp >= 140) keyFindings.push(`Elevated BP: ${vt.systolic_bp}/${vt.diastolic_bp}`);
    if (vt.spo2_percent < 96) keyFindings.push(`Low SpO₂: ${vt.spo2_percent}%`);

    return {
        summary: summary.trim(),
        key_findings: keyFindings,
        red_flags: redFlags,
        confidence: 0.88,
        disclaimer: aiConfig.disclaimers.general,
    };
}
