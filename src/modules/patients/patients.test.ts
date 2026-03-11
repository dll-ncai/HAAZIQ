import { describe, it, expect } from 'vitest';
import { createPatientSchema, addAllergySchema } from './patients.schema.js';

describe('Patient schema validation', () => {
    it('should accept valid patient', () => {
        const result = createPatientSchema.safeParse({
            first_name: 'Ahmed', last_name: 'Khan', gender: 'male',
            cnic: '61101-9876543-1', date_of_birth: '1968-05-15',
        });
        expect(result.success).toBe(true);
    });

    it('should reject invalid CNIC format', () => {
        const result = createPatientSchema.safeParse({
            first_name: 'Test', last_name: 'User', gender: 'male',
            cnic: '12345',
        });
        expect(result.success).toBe(false);
    });

    it('should reject empty first name', () => {
        const result = createPatientSchema.safeParse({ first_name: '', last_name: 'Khan', gender: 'male' });
        expect(result.success).toBe(false);
    });

    it('should accept allergy with severity', () => {
        const result = addAllergySchema.safeParse({ allergen: 'Penicillin', severity: 'severe' });
        expect(result.success).toBe(true);
    });
});
