import { z } from 'zod';

export const searchMedicineSchema = z.object({
    q: z.string().min(2)
});

export const favoriteMedicineSchema = z.object({
    medicine_id: z.string().uuid()
});
