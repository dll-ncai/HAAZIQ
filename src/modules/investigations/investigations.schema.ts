import { z } from 'zod';

export const createInvestigationSchema = z.object({
    visit_id: z.string().uuid(),
    test_name: z.string().min(1).max(255),
    clinical_indication: z.string().optional(),
    urgency: z.enum(['routine', 'urgent', 'emergency']).default('routine')
});

export const updateInvestigationResultSchema = z.object({
    status: z.enum(['ordered', 'pending', 'result_available', 'reviewed']),
    result_summary: z.string().optional(),
    is_abnormal: z.boolean().optional(),
    interpretation: z.string().optional(),
    completed_at: z.string().datetime().optional(),
    reviewed_at: z.string().datetime().optional()
});

export type CreateInvestigationInput = z.infer<typeof createInvestigationSchema>;
export type UpdateInvestigationResultInput = z.infer<typeof updateInvestigationResultSchema>;
