import { z } from 'zod';

export const recordVitalsSchema = z.object({
    systolic_bp: z.number().int().min(40).max(300).optional(),
    diastolic_bp: z.number().int().min(20).max(200).optional(),
    heart_rate: z.number().int().min(20).max(250).optional(),
    temperature_celsius: z.number().min(30).max(45).optional(),
    spo2_percent: z.number().min(50).max(100).optional(),
    weight_kg: z.number().min(0.5).max(300).optional(),
    respiratory_rate: z.number().int().min(4).max(60).optional(),
    pain_score: z.number().int().min(0).max(10).optional(),
});
export type RecordVitalsInput = z.infer<typeof recordVitalsSchema>;
