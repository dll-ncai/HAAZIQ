import { describe, it, expect } from 'vitest';
import { parsePagination, paginatedResult, offsetFromParams } from './pagination.js';

describe('Pagination', () => {
    it('should parse default values', () => {
        const result = parsePagination({});
        expect(result.page).toBe(1);
        expect(result.limit).toBe(20);
    });

    it('should cap limit at 100', () => {
        const result = parsePagination({ limit: '500' });
        expect(result.limit).toBe(100);
    });

    it('should not allow page 0', () => {
        const result = parsePagination({ page: '0' });
        expect(result.page).toBe(1);
    });

    it('should build paginated result correctly', () => {
        const result = paginatedResult(['a', 'b'], 50, { page: 3, limit: 10 });
        expect(result.data).toEqual(['a', 'b']);
        expect(result.pagination.total).toBe(50);
        expect(result.pagination.totalPages).toBe(5);
        expect(result.pagination.page).toBe(3);
    });

    it('should compute correct offset', () => {
        expect(offsetFromParams({ page: 1, limit: 20 })).toBe(0);
        expect(offsetFromParams({ page: 3, limit: 10 })).toBe(20);
    });
});
