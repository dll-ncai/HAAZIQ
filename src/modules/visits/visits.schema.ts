import { z } from 'zod';

export const createVisitSchema = z.object({
    patient_id: z.string().uuid(),
    appointment_id: z.string().uuid().optional(),
    doctor_id: z.string().uuid().optional(),
    chief_complaint: z.string().optional(),
});

export const completeVisitSchema = z.object({
    outcome: z.enum(['treated', 'referred', 'follow_up', 'discharged']).optional(),
    diagnosis: z.string().max(255).optional(),
    icd10_code: z.string().max(10).optional(),
});

export type CreateVisitInput = z.infer<typeof createVisitSchema>;
export type CompleteVisitInput = z.infer<typeof completeVisitSchema>;
