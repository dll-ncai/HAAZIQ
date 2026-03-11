import { z } from 'zod';

export const aiActionSchema = z.object({
    action: z.enum(['accepted', 'overridden', 'dismissed']),
    override_reason: z.string().max(2000).optional(),
});

export const registerVersionSchema = z.object({
    service_name: z.string().min(1).max(100),
    model_name: z.string().min(1).max(200),
    version: z.string().min(1).max(50),
    provider: z.string().min(1).max(100),
    config: z.record(z.unknown()).default({}),
    notes: z.string().optional(),
});

export const activateVersionSchema = z.object({
    service_name: z.string().min(1),
    version: z.string().min(1),
});

export type AiActionInput = z.infer<typeof aiActionSchema>;
export type RegisterVersionInput = z.infer<typeof registerVersionSchema>;
export type ActivateVersionInput = z.infer<typeof activateVersionSchema>;
