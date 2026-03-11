import type { FastifyRequest, FastifyReply } from 'fastify';
import { AppError } from '../utils/errors.js';

/**
 * Guard that checks the user's role against an allowed list.
 */
export function requireRole(...allowedRoles: string[]) {
    return async (request: FastifyRequest, _reply: FastifyReply) => {
        const user = request.currentUser;
        if (!user) throw AppError.unauthorized();
        if (!allowedRoles.includes(user.role)) {
            throw AppError.forbidden(`Role '${user.role}' not authorized for this endpoint`);
        }
    };
}

/**
 * Guard that checks for a specific permission in the user's JWT claims.
 */
export function requirePermission(permission: string) {
    return async (request: FastifyRequest, _reply: FastifyReply) => {
        const user = request.currentUser;
        if (!user) throw AppError.unauthorized();
        if (!user.permissions?.includes(permission)) {
            throw AppError.forbidden(`Permission '${permission}' required`);
        }
    };
}

/**
 * Guard that restricts access to the user's own facility.
 * Checks a 'facilityId' param or body field against the JWT facilityId.
 */
export function requireFacilityScope() {
    return async (request: FastifyRequest, _reply: FastifyReply) => {
        const user = request.currentUser;
        if (!user) throw AppError.unauthorized();
        if (user.role === 'admin') return; // admins bypass

        const params = request.params as Record<string, string>;
        const body = request.body as Record<string, unknown> | undefined;
        const facilityId = params.facilityId || body?.facility_id;

        if (facilityId && facilityId !== user.facilityId) {
            throw AppError.forbidden('Cannot access resources outside your facility');
        }
    };
}
