import { z } from 'zod';

export const auditQuerySchema = z.object({
    user_id: z.string().uuid().optional(),
    module: z.string().optional(),
    action: z.string().optional(),
    entity_type: z.string().optional(),
    date_from: z.string().optional(),
    date_to: z.string().optional(),
});
export type AuditQueryInput = z.infer<typeof auditQuerySchema>;
