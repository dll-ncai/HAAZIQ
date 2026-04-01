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

    // RF-08: Acute chest / heart pain
    const chestPainSymptom = input.symptoms.find(s => 
        (s.name.toLowerCase().includes('chest pain') || s.name.toLowerCase().includes('heart pain'))
    );
    const hasDiaphoresis = input.symptoms.some(s => s.name.toLowerCase().includes('diaphoresis') || s.name.toLowerCase().includes('sweating'));
    if (chestPainSymptom) {
        if (chestPainSymptom.severity === 'severe' || hasDiaphoresis) {
            rules.push({ rule_id: 'RF-08', rule_name: 'Severe chest/heart pain or chest pain + diaphoresis', points: 100 });
            specialty = 'cardiology'; description = 'Acute cardiac event suspected';
        }
    }

    // RF-13: Severe Respiratory distress
    const hasSevereBreathingIssue = input.symptoms.some(s => 
        (s.name.toLowerCase().includes('breathing') || s.name.toLowerCase().includes('shortness of breath')) && 
        s.severity === 'severe'
    );
    if (hasSevereBreathingIssue || (input.respiratory_rate !== undefined && input.respiratory_rate > 30)) {
        rules.push({ rule_id: 'RF-13', rule_name: 'Severe respiratory distress', points: 100 });
        specialty = 'pulmonology'; description = 'Acute respiratory failure suspected';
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

    // RF-14: Neurological Emergency (Seizures / Sudden Paralysis)
    const hasSevereNeuro = input.symptoms.some(s => 
        (s.name.toLowerCase().includes('seizure') || s.name.toLowerCase().includes('paralysis') || s.name.toLowerCase().includes('droop')) && 
        s.severity === 'severe'
    );
    if (hasSevereNeuro) {
        rules.push({ rule_id: 'RF-14', rule_name: 'Severe neurological emergency', points: 100 });
        specialty = 'neurology'; description = 'Acute neurological event suspected';
    }

    // RF-15: Critical GI Bleed (Hematemesis)
    const hasGIBleeding = input.symptoms.some(s => 
        (s.name.toLowerCase().includes('vomit blood') || s.name.toLowerCase().includes('blood in stool')) && 
        s.severity === 'severe'
    );
    if (hasGIBleeding) {
        rules.push({ rule_id: 'RF-15', rule_name: 'Severe GI bleeding', points: 100 });
        specialty = 'surgery'; description = 'Critical GI bleeding suspected';
    }

    // RF-16: Obstetric / Abdominal Critical
    if (input.is_pregnant && input.symptoms.some(s => s.severity === 'severe' && (s.body_system === 'obstetric' || s.body_system === 'gastrointestinal'))) {
        rules.push({ rule_id: 'RF-16', rule_name: 'Severe pain in pregnancy', points: 100 });
        specialty = 'gynecology'; description = 'Obstetric / Abdominal emergency';
    }

    return { fired: rules.length > 0, rules, specialty, description };
}
