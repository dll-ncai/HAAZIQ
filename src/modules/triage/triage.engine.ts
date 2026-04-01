import type { TriageInput, TriageOutput, TriageRule } from '../../types/models.js';
import { BODY_SYSTEM_WEIGHTS, SEVERITY_MULTIPLIER, SYSTEM_TO_SPECIALTY, TriagePriority, SeverityLevel } from '../../types/enums.js';
import type { BodySystem } from '../../types/enums.js';
import { checkRedFlags } from './triage.rules.js';

// ─── Severity/Routing ordering for max() comparisons ───
const SEVERITY_ORDER: Record<string, number> = { routine: 0, priority: 1, urgent: 2, emergency: 3 };
const ROUTING_ORDER: Record<string, number> = { manage_at_bhu: 0, doctor_review: 1, urgent_referral: 2, emergency_referral: 3 };
function maxSev(a: string, b: string) { return SEVERITY_ORDER[a] >= SEVERITY_ORDER[b] ? a : b; }
function maxRoute(a: string, b: string) { return ROUTING_ORDER[a] >= ROUTING_ORDER[b] ? a : b; }

// ─── Map severity string to TriagePriority enum ───
function severityToPriority(s: string): TriagePriority {
    switch (s) {
        case 'emergency': return TriagePriority.Emergency;
        case 'urgent': return TriagePriority.Urgent;
        case 'priority': return TriagePriority.SemiUrgent;
        default: return TriagePriority.Routine;
    }
}

// ════════════════════════════════════════════
// PUBLIC: Main triage evaluation function
// ════════════════════════════════════════════
export function evaluateTriage(input: TriageInput): TriageOutput {
    const matchedRules: TriageRule[] = [];

    // ─── PHASE 1: Composite Scoring (Always do this for breakdown) ───
    // 1a: Vital Signs (max 40)
    const vitalScores = scoreVitals(input, matchedRules);
    vitalScores.sort((a, b) => b - a);
    const vitalScore = Math.min(vitalScores.slice(0, 4).reduce((s, v) => s + v, 0), 40);

    // 1b: Symptoms (max 30)
    const { symptomScore, bodySystemScores } = scoreSymptoms(input, matchedRules);

    // 1c: Context (max 30)
    const contextScore = scoreContext(input, matchedRules);

    const compositeScore = vitalScore + symptomScore + contextScore;

    // ─── PHASE 2: Red Flag Scan ───
    const rfResult = checkRedFlags(input);
    if (rfResult.fired) {
        return {
            severity: 'emergency',
            routing: 'emergency_referral',
            suggested_specialty: rfResult.specialty,
            composite_score: Math.max(100, compositeScore),
            vital_score: vitalScore, 
            symptom_score: symptomScore, 
            context_score: contextScore,
            matched_rules: [...matchedRules, ...rfResult.rules],
            red_flags_fired: rfResult.rules,
            explanation: `RED FLAG: ${rfResult.description}`,
            computed_priority: TriagePriority.Emergency,
        };
    }

    // ─── PHASE 3: Classification ───
    let severity: string, routing: string;
    if (compositeScore >= 70) { severity = 'emergency'; routing = 'emergency_referral'; }
    else if (compositeScore >= 45) { severity = 'urgent'; routing = 'urgent_referral'; }
    else if (compositeScore >= 20) { severity = 'priority'; routing = 'doctor_review'; }
    else { severity = 'routine'; routing = 'manage_at_bhu'; }

    // Escalation rules
    ({ severity, routing } = applyEscalations(input, severity, routing, matchedRules));

    // Specialty suggestion
    const specialty = suggestSpecialty(bodySystemScores, input.age_years, input.is_pregnant);

    const explanation = buildExplanation(vitalScore, symptomScore, contextScore, compositeScore, severity, routing, matchedRules);

    return {
        severity: severity as any,
        routing: routing as any,
        suggested_specialty: specialty,
        composite_score: compositeScore,
        vital_score: vitalScore,
        symptom_score: symptomScore,
        context_score: contextScore,
        matched_rules: matchedRules,
        red_flags_fired: [],
        explanation,
        computed_priority: severityToPriority(severity),
    };
}

// ─── Vital Scoring ───
function scoreVitals(input: TriageInput, rules: TriageRule[]): number[] {
    const scores: number[] = [];

    // SBP
    if (input.systolic_bp !== undefined) {
        let pts = 0;
        if (input.systolic_bp >= 180 || input.systolic_bp < 80) pts = 10;
        else if (input.systolic_bp >= 160 || input.systolic_bp < 90) pts = 6;
        else if (input.systolic_bp >= 140 || (input.systolic_bp >= 80 && input.systolic_bp < 100)) pts = 3;
        scores.push(pts);
        if (pts > 0) rules.push({ rule_id: 'VIT-SBP', rule_name: `SBP ${input.systolic_bp} (${pts >= 10 ? 'severe' : pts >= 6 ? 'moderate' : 'mild'})`, points: pts });
    }

    // DBP
    if (input.diastolic_bp !== undefined) {
        let pts = 0;
        if (input.diastolic_bp >= 120) pts = 10;
        else if (input.diastolic_bp >= 100) pts = 6;
        else if (input.diastolic_bp >= 90) pts = 3;
        scores.push(pts);
        if (pts > 0) rules.push({ rule_id: 'VIT-DBP', rule_name: `DBP ${input.diastolic_bp}`, points: pts });
    }

    // Heart rate
    if (input.heart_rate !== undefined) {
        let pts = 0;
        if (input.heart_rate > 130 || input.heart_rate < 40) pts = 10;
        else if (input.heart_rate > 110 || input.heart_rate < 50) pts = 6;
        else if (input.heart_rate > 100 || input.heart_rate < 60) pts = 3;
        scores.push(pts);
        if (pts > 0) rules.push({ rule_id: 'VIT-HR', rule_name: `HR ${input.heart_rate}`, points: pts });
    }

    // Temperature
    if (input.temperature_c !== undefined) {
        let pts = 0;
        if (input.temperature_c >= 39.5 || input.temperature_c < 35.0) pts = 10;
        else if (input.temperature_c >= 38.5 || input.temperature_c < 35.5) pts = 6;
        else if (input.temperature_c >= 37.5 || input.temperature_c < 36.1) pts = 3;
        scores.push(pts);
        if (pts > 0) rules.push({ rule_id: 'VIT-TEMP', rule_name: `Temp ${input.temperature_c}°C`, points: pts });
    }

    // SpO2
    if (input.spo2_percent !== undefined) {
        let pts = 0;
        if (input.spo2_percent < 90) pts = 10;
        else if (input.spo2_percent < 93) pts = 6;
        else if (input.spo2_percent < 96) pts = 3;
        scores.push(pts);
        if (pts > 0) rules.push({ rule_id: 'VIT-SPO2', rule_name: `SpO₂ ${input.spo2_percent}%`, points: pts });
    }

    // Respiratory rate
    if (input.respiratory_rate !== undefined) {
        let pts = 0;
        if (input.respiratory_rate > 30 || input.respiratory_rate < 8) pts = 10;
        else if (input.respiratory_rate > 24 || input.respiratory_rate < 10) pts = 6;
        else if (input.respiratory_rate > 20 || input.respiratory_rate < 12) pts = 3;
        scores.push(pts);
        if (pts > 0) rules.push({ rule_id: 'VIT-RR', rule_name: `RR ${input.respiratory_rate}`, points: pts });
    }

    // Obstetric vital modifiers
    if (input.is_pregnant) {
        if (input.systolic_bp >= 140 || input.diastolic_bp >= 90) {
            scores.push(5);
            rules.push({ rule_id: 'VIT-OBS-HTN', rule_name: 'Hypertension in pregnancy', points: 5 });
        }
        if (input.heart_rate > 120) scores.push(3);
        if (input.temperature_c >= 38.0) scores.push(3);
    }

    return scores;
}

// ─── Symptom Scoring ───
function scoreSymptoms(input: TriageInput, rules: TriageRule[]): { symptomScore: number; bodySystemScores: Record<string, number> } {
    const bodySystemScores: Record<string, number> = {};
    let total = 0;

    for (const symptom of input.symptoms) {
        const weight = BODY_SYSTEM_WEIGHTS[symptom.body_system as BodySystem] || 2;
        const multiplier = SEVERITY_MULTIPLIER[symptom.severity as SeverityLevel] || 1;
        const pts = weight * multiplier;
        total += pts;
        bodySystemScores[symptom.body_system] = (bodySystemScores[symptom.body_system] || 0) + pts;
        rules.push({ rule_id: `SYM-${symptom.body_system}`, rule_name: `${symptom.name} (${symptom.severity})`, points: pts });
    }

    return { symptomScore: Math.min(total, 30), bodySystemScores };
}

// ─── Context Scoring ───
function scoreContext(input: TriageInput, rules: TriageRule[]): number {
    let score = 0;

    // Age
    if (input.age_years < 1) { score += 8; rules.push({ rule_id: 'CTX-AGE-INFANT', rule_name: 'Age < 1 year', points: 8 }); }
    else if (input.age_years <= 5) { score += 5; rules.push({ rule_id: 'CTX-AGE-CHILD', rule_name: 'Age 1–5 years', points: 5 }); }
    else if (input.age_years > 80) { score += 8; rules.push({ rule_id: 'CTX-AGE-80', rule_name: 'Age > 80', points: 8 }); }
    else if (input.age_years > 70) { score += 5; rules.push({ rule_id: 'CTX-AGE-70', rule_name: 'Age > 70', points: 5 }); }

    // Pregnancy
    if (input.is_pregnant) {
        score += 5; rules.push({ rule_id: 'CTX-PREG', rule_name: 'Pregnant', points: 5 });
        if (input.gestational_weeks && input.gestational_weeks >= 37) {
            score += 3; rules.push({ rule_id: 'CTX-PREG-TERM', rule_name: 'Near-term pregnancy', points: 3 });
        }
    }

    // Chronic diseases
    const n = input.chronic_conditions.length;
    if (n >= 3) { score += 8; rules.push({ rule_id: 'CTX-CHRONIC3', rule_name: '≥3 chronic conditions', points: 8 }); }
    else if (n === 2) { score += 5; rules.push({ rule_id: 'CTX-CHRONIC2', rule_name: '2 chronic conditions', points: 5 }); }
    else if (n === 1) { score += 3; rules.push({ rule_id: 'CTX-CHRONIC1', rule_name: '1 chronic condition', points: 3 }); }

    // Diabetes + infection
    if (input.chronic_conditions.includes('diabetes') && input.temperature_c > 38.0) {
        score += 5; rules.push({ rule_id: 'CTX-DM-INF', rule_name: 'Diabetic with infection', points: 5 });
    }

    // Duration (acute onset)
    const durations = input.symptoms.map(s => s.duration_hours).filter(d => d > 0);
    const minDuration = durations.length > 0 ? Math.min(...durations) : 999;
    if (minDuration < 2) { score += 5; rules.push({ rule_id: 'CTX-ACUTE', rule_name: 'Acute onset < 2 hours', points: 5 }); }
    else if (minDuration <= 24) { score += 2; }

    // Pain
    if (input.pain_score >= 9) { score += 6; rules.push({ rule_id: 'CTX-PAIN9', rule_name: 'Pain 9–10/10', points: 6 }); }
    else if (input.pain_score >= 7) { score += 3; rules.push({ rule_id: 'CTX-PAIN7', rule_name: 'Pain 7–8/10', points: 3 }); }

    return Math.min(score, 30);
}

// ─── Escalation Rules ───
function applyEscalations(input: TriageInput, severity: string, routing: string, rules: TriageRule[]) {
    // SE-01: Suicidal ideation
    if (input.red_flags.includes('suicidal_ideation') || input.red_flags.includes('self_harm')) {
        severity = maxSev(severity, 'priority'); routing = maxRoute(routing, 'doctor_review');
        rules.push({ rule_id: 'SE-01', rule_name: 'Suicidal ideation escalation', points: 0 });
    }
    // SE-02: Pregnant + hypertensive
    if (input.is_pregnant && input.systolic_bp >= 140) {
        severity = maxSev(severity, 'urgent'); routing = maxRoute(routing, 'urgent_referral');
        rules.push({ rule_id: 'SE-02', rule_name: 'HTN in pregnancy', points: 0 });
    }
    // SE-03: Infant fever
    if (input.age_years < 1 && input.temperature_c >= 38.0) {
        severity = maxSev(severity, 'urgent'); routing = maxRoute(routing, 'urgent_referral');
        rules.push({ rule_id: 'SE-03', rule_name: 'Infant fever', points: 0 });
    }
    // SE-04: Cardiac history + chest pain
    if (input.chronic_conditions.includes('cardiac_disease') && input.symptoms.some(s => s.name === 'chest_pain')) {
        severity = maxSev(severity, 'urgent'); routing = maxRoute(routing, 'urgent_referral');
        rules.push({ rule_id: 'SE-04', rule_name: 'Cardiac history + chest pain', points: 0 });
    }
    // SE-05: Diabetic + altered consciousness
    if (input.chronic_conditions.includes('diabetes') && input.red_flags.includes('altered_consciousness')) {
        severity = maxSev(severity, 'emergency'); routing = maxRoute(routing, 'emergency_referral');
        rules.push({ rule_id: 'SE-05', rule_name: 'Diabetic + altered consciousness', points: 0 });
    }
    // SE-06: Pain 10
    if (input.pain_score === 10) {
        severity = maxSev(severity, 'urgent'); routing = maxRoute(routing, 'doctor_review');
        rules.push({ rule_id: 'SE-06', rule_name: 'Maximum pain score', points: 0 });
    }

    return { severity, routing };
}

// ─── Specialty Suggestion ───
function suggestSpecialty(bodySystemScores: Record<string, number>, age: number, isPregnant: boolean): string {
    if (Object.keys(bodySystemScores).length === 0) return 'medicine';
    const topSystem = Object.entries(bodySystemScores).sort((a, b) => b[1] - a[1])[0][0];
    let specialty = SYSTEM_TO_SPECIALTY[topSystem as BodySystem] || 'medicine';
    if (age < 15 && specialty === 'medicine') specialty = 'pediatrics';
    if (isPregnant && 'obstetric' in bodySystemScores) specialty = 'gynecology';
    return specialty;
}

// ─── Explanation Builder ───
function buildExplanation(vs: number, ss: number, cs: number, total: number, sev: string, route: string, rules: TriageRule[]): string {
    const topRules = rules.filter(r => r.points > 0).sort((a, b) => b.points - a.points).slice(0, 5);
    const ruleDesc = topRules.map(r => r.rule_name).join(', ');
    return `Score ${total}/100 (${sev.toUpperCase()}). Vitals: ${vs}/40, Symptoms: ${ss}/30, Context: ${cs}/30. Top factors: ${ruleDesc}. Recommended: ${route.replace(/_/g, ' ')}.`;
}
