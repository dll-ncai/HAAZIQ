import { z } from 'zod';

export const analyticsQuerySchema = z.object({
    date_from: z.string().datetime().optional(),
    date_to: z.string().datetime().optional(),
    facility_id: z.string().uuid().optional(),
    export: z.enum(['csv']).optional(),
});

export type AnalyticsQueryInput = z.infer<typeof analyticsQuerySchema>;
