import { z } from 'zod';

export const createAppointmentSchema = z.object({
    patient_id: z.string().uuid(),
    doctor_id: z.string().uuid().optional().nullable(),
    appointment_date: z.string(),
    time_slot_start: z.string(),
    time_slot_end: z.string(),
    type: z.enum(['walk_in', 'scheduled', 'follow_up', 'emergency']),
    notes: z.string().optional(),
});

export const updateAppointmentSchema = z.object({
    appointment_date: z.string().optional(),
    time_slot_start: z.string().optional(),
    time_slot_end: z.string().optional(),
    status: z.enum(['scheduled', 'checked_in', 'in_progress', 'completed', 'cancelled', 'no_show']).optional(),
    notes: z.string().optional(),
});

export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;
export type UpdateAppointmentInput = z.infer<typeof updateAppointmentSchema>;
