import { describe, it, expect } from 'vitest';
import { createAppointmentSchema } from './appointments.schema.js';

describe('Appointment schema validation', () => {
    it('should accept valid appointment', () => {
        const result = createAppointmentSchema.safeParse({
            patient_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
            doctor_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567891',
            appointment_date: '2026-03-11',
            time_slot_start: '09:00',
            time_slot_end: '09:15',
            type: 'walk_in',
        });
        expect(result.success).toBe(true);
    });

    it('should reject invalid UUID for patient_id', () => {
        const result = createAppointmentSchema.safeParse({
            patient_id: 'not-a-uuid',
            doctor_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567891',
            appointment_date: '2026-03-11',
            time_slot_start: '09:00',
            time_slot_end: '09:15',
        });
        expect(result.success).toBe(false);
    });
});
