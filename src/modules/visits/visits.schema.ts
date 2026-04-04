import { z } from 'zod';

export const createVisitSchema = z.object({
    patient_id: z.string().uuid(),
    appointment_id: z.string().uuid().optional(),
    doctor_id: z.string().uuid().optional(),
    chief_complaint: z.string().optional(),
    emergency_override: z.boolean().default(false).optional(),
});

export const completeVisitSchema = z.object({
    outcome: z.enum(['treated', 'referred', 'follow_up', 'discharged']).optional(),
    diagnosis: z.string().max(255).optional(),
    icd10_code: z.string().max(10).optional(),
});

export const updateVisitStatusSchema = z.object({
    status: z.enum(['arrived', 'registered', 'intake_in_progress', 'triaged', 'waiting_for_doctor', 'under_consultation', 'managed_at_bhu', 'referred', 'referral_received', 'referral_reviewed', 'closed']),
    doctor_id: z.string().uuid().optional(),
});

export const updateDispositionSchema = z.object({
    gp_initial_decision: z.enum(['emergency', 'in_house', 'referral']).optional(),
    ai_disposition_recommendation: z.string().optional(),
    gp_final_decision: z.enum(['emergency', 'in_house', 'referral']).optional(),
    specialist_feedback: z.string().optional(),
});

export type CreateVisitInput = z.infer<typeof createVisitSchema>;
export type CompleteVisitInput = z.infer<typeof completeVisitSchema>;
export type UpdateVisitStatusInput = z.infer<typeof updateVisitStatusSchema>;
export type UpdateDispositionInput = z.infer<typeof updateDispositionSchema>;
