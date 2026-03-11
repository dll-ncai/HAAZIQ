import { describe, it, expect } from 'vitest';
import { toCSV } from './analytics.service.js';
import { analyticsQuerySchema } from './analytics.schema.js';

describe('Analytics Exporter', () => {
    it('should format data as CSV', () => {
        const data = [
            { name: 'Cardiology', count: 45, confidence: 0.8 },
            { name: 'Pediatrics, General', count: 12, confidence: 0.9 } // Has comma
        ];
        const csv = toCSV(data);

        const lines = csv.split('\\n');
        expect(lines[0]).toBe('name,count,confidence');
        expect(lines[1]).toBe('Cardiology,45,0.8');
        expect(lines[2]).toBe('"Pediatrics, General",12,0.9');
    });

    it('should return empty string for empty data', () => {
        expect(toCSV([])).toBe('');
    });
});

describe('Analytics Schemas', () => {
    it('should parse optional valid dates', () => {
        const res = analyticsQuerySchema.safeParse({ export: 'csv' });
        expect(res.success).toBe(true);
    });
});
