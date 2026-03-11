import { describe, it, expect } from 'vitest';
import { createSymptomsSchema } from './symptoms.schema.js';

describe('Symptoms schema validation', () => {
    it('should accept valid symptoms array', () => {
        const result = createSymptomsSchema.safeParse({
            symptoms: [
                { body_system: 'cardiovascular', symptom_name: 'Chest pain', severity: 'severe', duration_value: 2, duration_unit: 'days' },
                { body_system: 'respiratory', symptom_name: 'Dyspnea', severity: 'moderate' },
            ],
        });
        expect(result.success).toBe(true);
    });

    it('should reject invalid body system', () => {
        const result = createSymptomsSchema.safeParse({
            symptoms: [{ body_system: 'alien', symptom_name: 'X', severity: 'mild' }],
        });
        expect(result.success).toBe(false);
    });

    it('should reject empty symptoms array', () => {
        const result = createSymptomsSchema.safeParse({ symptoms: [] });
        expect(result.success).toBe(false);
    });
});
