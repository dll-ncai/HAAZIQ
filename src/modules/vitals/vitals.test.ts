import { describe, it, expect } from 'vitest';
import { detectAbnormals } from './vitals.service.js';

describe('Vitals Abnormal Detection', () => {
    it('should detect no abnormals for normal vitals', () => {
        const result = detectAbnormals({ systolic_bp: 120, diastolic_bp: 80, heart_rate: 75, temperature_celsius: 37.0, spo2_percent: 98, respiratory_rate: 16 });
        expect(result.is_abnormal).toBe(false);
        expect(Object.keys(result.abnormal_flags)).toHaveLength(0);
    });

    it('should flag critical SBP', () => {
        const result = detectAbnormals({ systolic_bp: 185 });
        expect(result.is_abnormal).toBe(true);
        expect(result.abnormal_flags.systolic_bp).toBe('critical');
    });

    it('should flag high SBP', () => {
        const result = detectAbnormals({ systolic_bp: 150 });
        expect(result.is_abnormal).toBe(true);
        expect(result.abnormal_flags.systolic_bp).toBe('high');
    });

    it('should flag critical heart rate (bradycardia)', () => {
        const result = detectAbnormals({ heart_rate: 35 });
        expect(result.is_abnormal).toBe(true);
        expect(result.abnormal_flags.heart_rate).toBe('critical');
    });

    it('should flag critical heart rate (tachycardia)', () => {
        const result = detectAbnormals({ heart_rate: 140 });
        expect(result.is_abnormal).toBe(true);
        expect(result.abnormal_flags.heart_rate).toBe('critical');
    });

    it('should flag low SpO₂', () => {
        const result = detectAbnormals({ spo2_percent: 93 });
        expect(result.is_abnormal).toBe(true);
        expect(result.abnormal_flags.spo2_percent).toBe('low');
    });

    it('should flag critical SpO₂', () => {
        const result = detectAbnormals({ spo2_percent: 85 });
        expect(result.is_abnormal).toBe(true);
        expect(result.abnormal_flags.spo2_percent).toBe('critical');
    });

    it('should flag critical temperature (hypothermia)', () => {
        const result = detectAbnormals({ temperature_celsius: 34.5 });
        expect(result.is_abnormal).toBe(true);
        expect(result.abnormal_flags.temperature_celsius).toBe('critical');
    });

    it('should flag high temperature', () => {
        const result = detectAbnormals({ temperature_celsius: 38.2 });
        expect(result.is_abnormal).toBe(true);
        expect(result.abnormal_flags.temperature_celsius).toBe('high');
    });

    it('should flag multiple abnormals simultaneously', () => {
        const result = detectAbnormals({ systolic_bp: 190, heart_rate: 135, spo2_percent: 88, temperature_celsius: 39.8 });
        expect(result.is_abnormal).toBe(true);
        expect(Object.keys(result.abnormal_flags).length).toBeGreaterThanOrEqual(4);
    });
});
