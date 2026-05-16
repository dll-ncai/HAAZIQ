import { z } from 'zod';

export const createPatientSchema = z.object({
    first_name: z.string().min(1).max(100),
    last_name: z.string().min(1).max(100),
    cnic: z.string().regex(/^\d{5}-\d{7}-\d$/).optional(),
    date_of_birth: z.string().optional(),
    age_years: z.number().int().min(0).max(150),
    gender: z.enum(['male', 'female', 'other']),
    blood_group: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown']).optional(),
    phone: z.string().regex(/^\d{11}$/).optional(),
    address: z.string().optional(),
    city: z.string().max(100).optional(),
    emergency_contact_name: z.string().max(200).optional(),
    emergency_contact_phone: z.string().max(20).optional(),
    chronic_conditions: z.array(z.string()).optional(),
});

export const updatePatientSchema = z.object({
    phone: z.string().max(20).optional(),
    address: z.string().optional(),
    emergency_contact_name: z.string().max(200).optional(),
    emergency_contact_phone: z.string().max(20).optional(),
    city: z.string().max(100).optional(),
});

export const addAllergySchema = z.object({
    allergen: z.string().min(1).max(255),
    reaction: z.string().max(255).optional(),
    severity: z.enum(['mild', 'moderate', 'severe']),
});

export const addChronicConditionSchema = z.object({
    condition_name: z.string().min(1).max(255),
    icd10_code: z.string().max(10).optional(),
    diagnosed_date: z.string().optional(),
    notes: z.string().optional(),
});

export type CreatePatientInput = z.infer<typeof createPatientSchema>;
export type UpdatePatientInput = z.infer<typeof updatePatientSchema>;
export type AddAllergyInput = z.infer<typeof addAllergySchema>;
export type AddChronicConditionInput = z.infer<typeof addChronicConditionSchema>;
