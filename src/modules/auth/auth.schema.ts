import { z } from 'zod';

export const loginSchema = z.object({
    username: z.string().min(1).max(100),
    password: z.string().min(8),
});

export const createUserSchema = z.object({
    username: z.string().min(3).max(100),
    email: z.string().email(),
    password: z.string().min(8),
    role: z.enum(['receptionist', 'bhu_doctor', 'specialist', 'admin']),
    facility_id: z.string().uuid().optional(),
    department_id: z.string().uuid().optional(),
    full_name: z.string().min(1).max(200),
    cnic: z.string().regex(/^\d{5}-\d{7}-\d$/).optional(),
    phone: z.string().max(20).optional(),
    designation: z.string().max(100).optional(),
    specialization: z.string().max(100).optional(),
    license_number: z.string().max(50).optional(),
});

export const updateUserSchema = z.object({
    status: z.enum(['active', 'inactive', 'suspended']).optional(),
    role: z.enum(['receptionist', 'bhu_doctor', 'specialist', 'admin']).optional(),
    email: z.string().email().optional(),
    full_name: z.string().min(1).max(200).optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
