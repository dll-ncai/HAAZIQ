import { describe, it, expect } from 'vitest';
import { assignReferralSchema, receivingNoteSchema, updateReviewStatusSchema } from './receiving.schema.js';

describe('Receiving Department Schemas', () => {
    it('should validate assign referral', () => {
        const good = assignReferralSchema.safeParse({ doctor_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890' });
        expect(good.success).toBe(true);

        const bad = assignReferralSchema.safeParse({ doctor_id: 'not-uuid' });
        expect(bad.success).toBe(false);
    });

    it('should validate receiving note', () => {
        const good = receivingNoteSchema.safeParse({ note: 'Patient examined, ECG ordered.' });
        expect(good.success).toBe(true);

        const bad = receivingNoteSchema.safeParse({ note: '' });
        expect(bad.success).toBe(false);
    });

    it('should validate status transitions', () => {
        for (const status of ['received', 'in_review', 'evaluated']) {
            expect(updateReviewStatusSchema.safeParse({ status }).success).toBe(true);
        }
        expect(updateReviewStatusSchema.safeParse({ status: 'closed' }).success).toBe(false);
        expect(updateReviewStatusSchema.safeParse({ status: 'sent' }).success).toBe(false);
    });
});
