import { query } from '../../../db/pool.js';
import { aiConfig } from '../ai.config.js';

interface SoapResult {
    subjective: string;
    objective: string;
    assessment: string;
    plan: string;
    suggested_icd10: { code: string; description: string } | null;
    confidence: number;
    disclaimer: string;
}

/**
 * Mock SOAP note generator.
 * Assembles S/O/A/P sections from structured clinical data.
 */
export async function generateSOAP(visitId: string): Promise<SoapResult> {
    const { rows: visit } = await query(
        `SELECT p.first_name, p.last_name, p.age_years, p.gender, v.chief_complaint
     FROM visits v JOIN patients p ON p.id = v.patient_id WHERE v.id = $1`,
        [visitId]
    );
    const v = visit[0] || {};

    const { rows: symptoms } = await query(
        'SELECT body_system, symptom_name, severity, duration_value, duration_unit FROM symptoms WHERE visit_id = $1',
        [visitId]
    );
    const { rows: vitals } = await query(
        'SELECT * FROM vitals WHERE visit_id = $1 ORDER BY recorded_at DESC LIMIT 1',
        [visitId]
    );
    const { rows: conditions } = await query(
        `SELECT condition_name FROM chronic_conditions
     WHERE patient_id = (SELECT patient_id FROM visits WHERE id = $1) AND status = 'active'`,
        [visitId]
    );
    const { rows: notes } = await query(
        'SELECT content FROM doctor_notes WHERE visit_id = $1 ORDER BY created_at DESC LIMIT 1',
        [visitId]
    );
    const { rows: triage } = await query(
        'SELECT computed_priority, suggested_specialty FROM triage_assessments WHERE visit_id = $1 ORDER BY evaluated_at DESC LIMIT 1',
        [visitId]
    );

    const vt = vitals[0] || {};

    // ─── Subjective ───
    const symptomDescs = symptoms.map((s: any) =>
        `${s.severity} ${s.symptom_name}${s.duration_value ? ` for ${s.duration_value} ${s.duration_unit}` : ''}`
    );
    const pmh = conditions.map((c: any) => c.condition_name).join(', ') || 'None reported';
    const subjective = `${v.age_years || '?'}yo ${v.gender === 'male' ? 'M' : v.gender === 'female' ? 'F' : 'patient'} `
        + `presents with ${v.chief_complaint || symptomDescs[0] || 'undocumented complaint'}. `
        + `${symptomDescs.length > 1 ? `Associated symptoms: ${symptomDescs.slice(1).join(', ')}.` : ''} `
        + `PMH: ${pmh}.`
        + (notes[0]?.content ? ` ${notes[0].content}` : '');

    // ─── Objective ───
    const objective = vt.systolic_bp
        ? `BP: ${vt.systolic_bp}/${vt.diastolic_bp} mmHg, HR: ${vt.heart_rate} bpm, `
        + `Temp: ${vt.temperature_celsius}°C, SpO₂: ${vt.spo2_percent}%, RR: ${vt.respiratory_rate}/min, `
        + `Weight: ${vt.weight_kg || 'N/A'} kg. `
        + (vt.is_abnormal ? `Abnormal flags: ${JSON.stringify(vt.abnormal_flags)}.` : 'All vitals within normal limits.')
        : 'Vitals not recorded.';

    // ─── Assessment ───
    const topSystem = symptoms[0]?.body_system || 'general';
    const icd10Map: Record<string, { code: string; desc: string }> = {
        cardiovascular: { code: 'I20.9', desc: 'Angina pectoris, unspecified' },
        respiratory: { code: 'J06.9', desc: 'Acute upper respiratory infection, unspecified' },
        neurological: { code: 'G43.9', desc: 'Migraine, unspecified' },
        gastrointestinal: { code: 'K30', desc: 'Functional dyspepsia' },
        musculoskeletal: { code: 'M54.5', desc: 'Low back pain' },
        general: { code: 'R53.83', desc: 'Other fatigue' },
    };
    const icd = icd10Map[topSystem] || icd10Map.general;
    const severity = triage[0]?.computed_priority || 'P4_routine';
    const assessment = `${icd.desc} (${icd.code}). Triage priority: ${severity}. `
        + `Specialty consideration: ${triage[0]?.suggested_specialty || 'general medicine'}.`;

    // ─── Plan ───
    const planItems = ['Continue monitoring vitals'];
    if (symptoms.some((s: any) => s.severity === 'severe')) planItems.unshift('Urgent evaluation warranted');
    if (severity.includes('P1') || severity.includes('P2')) planItems.push('Consider referral to specialist');
    planItems.push('Follow up as clinically indicated');
    const plan = planItems.map((item, i) => `${i + 1}. ${item}`).join('\n');

    return {
        subjective: subjective.trim(),
        objective: objective.trim(),
        assessment: assessment.trim(),
        plan,
        suggested_icd10: { code: icd.code, description: icd.desc },
        confidence: 0.85,
        disclaimer: aiConfig.disclaimers.general,
    };
}
