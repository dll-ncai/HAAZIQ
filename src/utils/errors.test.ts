import { describe, it, expect } from 'vitest';
import { AppError } from './errors.js';

describe('AppError', () => {
    it('should create a badRequest error with correct status', () => {
        const err = AppError.badRequest('Invalid input');
        expect(err.statusCode).toBe(400);
        expect(err.code).toBe('VALIDATION_ERROR');
        expect(err.message).toBe('Invalid input');
    });

    it('should create notFound error', () => {
        const err = AppError.notFound('Patient');
        expect(err.statusCode).toBe(404);
        expect(err.message).toBe('Patient not found');
    });

    it('should create conflict error', () => {
        const err = AppError.conflict('Duplicate CNIC');
        expect(err.statusCode).toBe(409);
        expect(err.code).toBe('CONFLICT');
    });
});
