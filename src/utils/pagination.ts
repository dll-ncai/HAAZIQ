import type { PaginationParams, PaginatedResult } from '../types/models.js';

export function parsePagination(query: Record<string, unknown>): PaginationParams {
    const page = Math.max(1, parseInt(String(query.page || '1'), 10));
    const limit = Math.min(100, Math.max(1, parseInt(String(query.limit || '20'), 10)));
    return { page, limit };
}

export function paginatedResult<T>(rows: T[], total: number, params: PaginationParams): PaginatedResult<T> {
    return {
        data: rows,
        pagination: {
            page: params.page,
            limit: params.limit,
            total,
            totalPages: Math.ceil(total / params.limit),
        },
    };
}

export function offsetFromParams(params: PaginationParams): number {
    return (params.page - 1) * params.limit;
}
