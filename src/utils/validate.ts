import type { ZodSchema } from 'zod';
import { AppError } from './errors.js';

export function validateBody<T>(schema: ZodSchema<T>, data: unknown): T {
    const result = schema.safeParse(data);
    if (!result.success) {
        const messages = result.error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join('; ');
        throw AppError.badRequest(messages);
    }
    return result.data;
}
