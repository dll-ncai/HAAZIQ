import { z } from 'zod';
import { BODY_SYSTEMS } from '../../types/enums.js';

export const createSymptomsSchema = z.object({
    symptoms: z.array(z.object({
        body_system: z.enum(BODY_SYSTEMS as unknown as [string, ...string[]]),
        symptom_name: z.string().min(1).max(255),
        severity: z.enum(['mild', 'moderate', 'severe']),
        duration_value: z.number().int().positive().optional(),
        duration_unit: z.enum(['minutes', 'hours', 'days', 'weeks', 'months']).optional(),
        free_text: z.string().optional(),
    })).min(1),
});
export type CreateSymptomsInput = z.infer<typeof createSymptomsSchema>;
