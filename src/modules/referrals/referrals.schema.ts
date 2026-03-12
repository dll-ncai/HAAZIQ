import { z } from 'zod';

export const createReferralSchema = z.object({
    visit_id: z.string().uuid(),
    target_facility_department_id: z.string().uuid(),
    urgency: z.enum(['routine', 'urgent', 'emergency']),
    reason: z.string().min(10),
    icd10_code: z.string().max(10).optional(),
    pregnancy_context: z.string().optional(),
    response_to_treatment: z.string().optional(),
});

export const updateReferralSchema = z.object({
    urgency: z.enum(['routine', 'urgent', 'emergency']).optional(),
    reason: z.string().min(10).optional(),
    target_facility_department_id: z.string().uuid().optional(),
});

export const referralFeedbackSchema = z.object({
    quality_rating: z.enum(['accurate', 'delayed', 'unnecessary', 'insufficient_information']),
    history_adequate: z.boolean().optional(),
    management_adequate: z.boolean().optional(),
    clinical_feedback: z.string().max(2000).optional(),
    improvement_suggestions: z.string().optional(),
});

export const closeReferralSchema = z.object({
    outcome_type: z.enum(['admitted', 'treated_discharged', 'further_referral', 'no_action']),
    outcome_details: z.string().optional(),
    treatment_summary: z.string().optional(),
    follow_up_plan: z.string().optional(),
});

export type CreateReferralInput = z.infer<typeof createReferralSchema>;
export type UpdateReferralInput = z.infer<typeof updateReferralSchema>;
export type ReferralFeedbackInput = z.infer<typeof referralFeedbackSchema>;
export type CloseReferralInput = z.infer<typeof closeReferralSchema>;
