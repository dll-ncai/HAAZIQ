import { z } from 'zod';

export const triageOverrideSchema = z.object({
    override_priority: z.enum(['P1_emergency', 'P2_urgent', 'P3_semi_urgent', 'P4_routine']),
    override_reason: z.string().min(10),
});
export type TriageOverrideInput = z.infer<typeof triageOverrideSchema>;
