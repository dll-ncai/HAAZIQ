import { z } from 'zod';

export const assignReferralSchema = z.object({
    doctor_id: z.string().uuid(),
});

export const receivingNoteSchema = z.object({
    note: z.string().min(1).max(5000),
});

export const updateReviewStatusSchema = z.object({
    status: z.enum(['received', 'in_review', 'evaluated']),
});

export type AssignReferralInput = z.infer<typeof assignReferralSchema>;
export type ReceivingNoteInput = z.infer<typeof receivingNoteSchema>;
export type UpdateReviewStatusInput = z.infer<typeof updateReviewStatusSchema>;
