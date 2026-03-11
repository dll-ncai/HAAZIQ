import type { TriageInput, TriageRule } from '../../types/models.js';

interface RedFlagResult {
    fired: boolean;
    rules: TriageRule[];
    specialty: string;
    description: string;
}

export function checkRedFlags(input: TriageInput): RedFlagResult {
    const rules: TriageRule[] = [];
    let specialty = 'emergency';
    let description = '';

    // RF-01: Cardiac arrest signs
    if (input.heart_rate === 0 || input.systolic_bp === 0 || input.spo2_percent === 0) {
        rules.push({ rule_id: 'RF-01', rule_name: 'Cardiac arrest signs', points: 100 });
        specialty = 'emergency'; description = 'Cardiac arrest signs detected';
    }

    // RF-02: Severe hypoxia
    if (input.spo2_percent < 85 && input.spo2_percent > 0) {
        rules.push({ rule_id: 'RF-02', rule_name: 'Severe hypoxia (SpO₂ < 85%)', points: 100 });
        specialty = 'pulmonology'; description = 'Severe hypoxia';
    }

    // RF-03: Hypertensive crisis
    if (input.systolic_bp >= 200 || input.diastolic_bp >= 120) {
        rules.push({ rule_id: 'RF-03', rule_name: 'Hypertensive crisis', points: 100 });
        specialty = 'cardiology'; description = 'Hypertensive crisis';
    }

    // RF-04: Severe hypotension / shock
    if (input.systolic_bp < 70 && input.systolic_bp > 0) {
        rules.push({ rule_id: 'RF-04', rule_name: 'Severe hypotension / shock', points: 100 });
        specialty = 'emergency'; description = 'Severe hypotension / shock';
    }

    // RF-05: Thunderclap headache
    if (input.red_flags.includes('sudden_onset_worst_headache')) {
        rules.push({ rule_id: 'RF-05', rule_name: 'Thunderclap headache', points: 100 });
        specialty = 'neurology'; description = 'Thunderclap headache';
    }

    // RF-06: Uncontrolled bleeding
    if (input.red_flags.includes('uncontrolled_bleeding')) {
        rules.push({ rule_id: 'RF-06', rule_name: 'Uncontrolled bleeding', points: 100 });
        specialty = 'surgery'; description = 'Uncontrolled bleeding';
    }

    // RF-07: Stroke signs
    if (input.red_flags.includes('facial_droop') || input.red_flags.includes('arm_weakness') || input.red_flags.includes('speech_slurred')) {
        rules.push({ rule_id: 'RF-07', rule_name: 'Stroke signs', points: 100 });
        specialty = 'neurology'; description = 'Stroke signs detected';
    }

    // RF-08: Acute chest pain + diaphoresis
    const hasSevereChestPain = input.symptoms.some(s => s.name === 'chest_pain' && s.severity === 'severe');
    const hasDiaphoresis = input.symptoms.some(s => s.name === 'diaphoresis');
    if (hasSevereChestPain && hasDiaphoresis) {
        rules.push({ rule_id: 'RF-08', rule_name: 'Severe chest pain + diaphoresis', points: 100 });
        specialty = 'cardiology'; description = 'Acute MI suspected';
    }

    // RF-09: Severe allergic reaction
    if (input.red_flags.includes('anaphylaxis_signs')) {
        rules.push({ rule_id: 'RF-09', rule_name: 'Anaphylaxis', points: 100 });
        specialty = 'emergency'; description = 'Severe allergic reaction';
    }

    // RF-10: Obstetric emergency
    if (input.is_pregnant && (input.red_flags.includes('vaginal_bleeding_heavy') || input.red_flags.includes('seizure_in_pregnancy') || input.red_flags.includes('severe_abdominal_pain'))) {
        rules.push({ rule_id: 'RF-10', rule_name: 'Obstetric emergency', points: 100 });
        specialty = 'gynecology'; description = 'Obstetric emergency';
    }

    // RF-11: Pediatric danger signs
    if (input.age_years < 5 && (input.red_flags.includes('not_feeding') || input.red_flags.includes('convulsions') || input.red_flags.includes('severe_dehydration'))) {
        rules.push({ rule_id: 'RF-11', rule_name: 'Pediatric danger signs', points: 100 });
        specialty = 'pediatrics'; description = 'Pediatric danger signs';
    }

    // RF-12: Altered consciousness
    if (input.red_flags.includes('unconscious') || input.red_flags.includes('gcs_below_8')) {
        rules.push({ rule_id: 'RF-12', rule_name: 'Altered consciousness', points: 100 });
        specialty = 'emergency'; description = 'Altered consciousness';
    }

    return { fired: rules.length > 0, rules, specialty, description };
}
