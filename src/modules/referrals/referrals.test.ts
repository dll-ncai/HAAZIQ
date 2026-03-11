import { describe, it, expect } from 'vitest';
import { classifyFeedbackText } from './referrals.service.js';

describe('Feedback Classification', () => {
    it('should classify accurate feedback', () => {
        const result = classifyFeedbackText('Well-documented referral, correct diagnosis confirmed by ECG');
        expect(result.classification).toBe('accurate');
        expect(result.confidence).toBeGreaterThan(0);
        expect(result.matched_keywords.length).toBeGreaterThan(0);
    });

    it('should classify delayed feedback', () => {
        const result = classifyFeedbackText('Referral was delayed, patient should have been sent earlier. Late presentation.');
        expect(result.classification).toBe('delayed');
    });

    it('should classify unnecessary feedback', () => {
        const result = classifyFeedbackText('This was unnecessary, could have managed at primary care level. Routine case.');
        expect(result.classification).toBe('unnecessary');
    });

    it('should classify insufficient information feedback', () => {
        const result = classifyFeedbackText('Incomplete documentation, missing information about vitals. No history provided.');
        expect(result.classification).toBe('insufficient_information');
    });

    it('should return unclassified for irrelevant text', () => {
        const result = classifyFeedbackText('The weather is nice today');
        expect(result.classification).toBe('unclassified');
        expect(result.confidence).toBe(0);
    });

    it('should handle mixed signals and pick dominant classification', () => {
        const result = classifyFeedbackText('Well-documented and accurate referral, but slightly delayed in timing');
        expect(['accurate', 'delayed']).toContain(result.classification);
        expect(result.confidence).toBeGreaterThan(0);
    });
});
