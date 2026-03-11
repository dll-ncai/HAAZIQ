import { describe, it, expect } from 'vitest';
import { evaluateTriage } from './triage.engine.js';
import type { TriageInput } from '../../types/models.js';

function baseInput(overrides: Partial<TriageInput> = {}): TriageInput {
    return {
        age_years: 40, sex: 'male', is_pregnant: false, gestational_weeks: null,
        chronic_conditions: [], systolic_bp: 120, diastolic_bp: 80, heart_rate: 75,
        temperature_c: 37.0, spo2_percent: 98, respiratory_rate: 16,
        symptoms: [], pain_score: 0, red_flags: [],
        ...overrides,
    };
}

describe('Triage Engine', () => {
    describe('Red Flags (Phase 1)', () => {
        it('should fire emergency for cardiac arrest signs (HR=0)', () => {
            const result = evaluateTriage(baseInput({ heart_rate: 0 }));
            expect(result.severity).toBe('emergency');
            expect(result.routing).toBe('emergency_referral');
            expect(result.composite_score).toBe(100);
            expect(result.red_flags_fired.length).toBeGreaterThan(0);
        });

        it('should fire emergency for severe hypoxia (SpO₂ < 85)', () => {
            const result = evaluateTriage(baseInput({ spo2_percent: 80 }));
            expect(result.severity).toBe('emergency');
            expect(result.suggested_specialty).toBe('pulmonology');
        });

        it('should fire emergency for hypertensive crisis', () => {
            const result = evaluateTriage(baseInput({ systolic_bp: 210 }));
            expect(result.severity).toBe('emergency');
            expect(result.suggested_specialty).toBe('cardiology');
        });

        it('should fire emergency for stroke signs', () => {
            const result = evaluateTriage(baseInput({ red_flags: ['facial_droop'] }));
            expect(result.severity).toBe('emergency');
            expect(result.suggested_specialty).toBe('neurology');
        });

        it('should fire emergency for obstetric emergency in pregnant patient', () => {
            const result = evaluateTriage(baseInput({ is_pregnant: true, red_flags: ['seizure_in_pregnancy'] }));
            expect(result.severity).toBe('emergency');
            expect(result.suggested_specialty).toBe('gynecology');
        });

        it('should fire emergency for pediatric danger signs', () => {
            const result = evaluateTriage(baseInput({ age_years: 2, red_flags: ['convulsions'] }));
            expect(result.severity).toBe('emergency');
            expect(result.suggested_specialty).toBe('pediatrics');
        });
    });

    describe('Composite Scoring (Phase 2)', () => {
        it('should return routine for normal vitals, no symptoms', () => {
            const result = evaluateTriage(baseInput());
            expect(result.severity).toBe('routine');
            expect(result.routing).toBe('manage_at_bhu');
            expect(result.composite_score).toBeLessThan(25);
        });

        it('should score elevated vitals correctly', () => {
            const result = evaluateTriage(baseInput({ systolic_bp: 168, diastolic_bp: 102, heart_rate: 112 }));
            expect(result.vital_score).toBeGreaterThan(10);
            expect(result.matched_rules.some(r => r.rule_id === 'VIT-SBP')).toBe(true);
        });

        it('should score symptoms by body system weight × severity', () => {
            const result = evaluateTriage(baseInput({
                symptoms: [
                    { body_system: 'cardiovascular', name: 'chest_pain', severity: 'severe', duration_hours: 48 },
                    { body_system: 'respiratory', name: 'dyspnea', severity: 'moderate', duration_hours: 48 },
                ],
            }));
            expect(result.symptom_score).toBeGreaterThan(0);
        });

        it('should score severe case as urgent', () => {
            const result = evaluateTriage(baseInput({
                age_years: 72, chronic_conditions: ['hypertension', 'diabetes', 'cardiac_disease'],
                systolic_bp: 168, diastolic_bp: 102, heart_rate: 112, spo2_percent: 93,
                symptoms: [
                    { body_system: 'cardiovascular', name: 'chest_pain', severity: 'severe', duration_hours: 48 },
                    { body_system: 'respiratory', name: 'dyspnea', severity: 'moderate', duration_hours: 24 },
                ],
                pain_score: 8,
            }));
            expect(['urgent', 'emergency']).toContain(result.severity);
            expect(['urgent_referral', 'emergency_referral']).toContain(result.routing);
        });
    });

    describe('Context Scoring', () => {
        it('should add points for infant (< 1 year)', () => {
            const result = evaluateTriage(baseInput({ age_years: 0 }));
            expect(result.context_score).toBeGreaterThan(5);
        });

        it('should add points for elderly (> 80)', () => {
            const result = evaluateTriage(baseInput({ age_years: 85 }));
            expect(result.context_score).toBeGreaterThan(5);
        });

        it('should add points for pregnancy', () => {
            const result = evaluateTriage(baseInput({ is_pregnant: true, sex: 'female' }));
            expect(result.context_score).toBeGreaterThan(0);
        });

        it('should add points for 3+ chronic conditions', () => {
            const result = evaluateTriage(baseInput({ chronic_conditions: ['hypertension', 'diabetes', 'asthma'] }));
            expect(result.matched_rules.some(r => r.rule_id === 'CTX-CHRONIC3')).toBe(true);
        });

        it('should add points for high pain score', () => {
            const result = evaluateTriage(baseInput({ pain_score: 9 }));
            expect(result.context_score).toBeGreaterThan(0);
        });
    });

    describe('Escalation Rules', () => {
        it('SE-02: pregnant + HTN → at least urgent', () => {
            const result = evaluateTriage(baseInput({ is_pregnant: true, sex: 'female', systolic_bp: 145 }));
            expect(['urgent', 'emergency']).toContain(result.severity);
        });

        it('SE-03: infant + fever → at least urgent', () => {
            const result = evaluateTriage(baseInput({ age_years: 0, temperature_c: 38.5 }));
            expect(['urgent', 'emergency']).toContain(result.severity);
        });

        it('SE-04: cardiac history + chest pain → at least urgent', () => {
            const result = evaluateTriage(baseInput({
                chronic_conditions: ['cardiac_disease'],
                symptoms: [{ body_system: 'cardiovascular', name: 'chest_pain', severity: 'moderate', duration_hours: 6 }],
            }));
            expect(['urgent', 'emergency']).toContain(result.severity);
        });

        it('SE-05: diabetic + altered consciousness → emergency', () => {
            const result = evaluateTriage(baseInput({
                chronic_conditions: ['diabetes'], red_flags: ['altered_consciousness'],
            }));
            expect(result.severity).toBe('emergency');
        });
    });

    describe('Specialty Suggestion', () => {
        it('should suggest cardiology for cardiovascular symptoms', () => {
            const result = evaluateTriage(baseInput({
                symptoms: [{ body_system: 'cardiovascular', name: 'palpitations', severity: 'moderate', duration_hours: 24 }],
            }));
            expect(result.suggested_specialty).toBe('cardiology');
        });

        it('should suggest pediatrics for child with general symptoms', () => {
            const result = evaluateTriage(baseInput({
                age_years: 4,
                symptoms: [{ body_system: 'general', name: 'fever', severity: 'moderate', duration_hours: 24 }],
            }));
            expect(result.suggested_specialty).toBe('pediatrics');
        });
    });

    describe('Explanation', () => {
        it('should generate a non-empty explanation string', () => {
            const result = evaluateTriage(baseInput({
                systolic_bp: 150,
                symptoms: [{ body_system: 'general', name: 'headache', severity: 'moderate', duration_hours: 48 }],
            }));
            expect(result.explanation).toBeTruthy();
            expect(result.explanation).toContain('Score');
        });
    });
});
