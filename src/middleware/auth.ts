import type { FastifyRequest, FastifyReply } from 'fastify';
import type { JwtPayload } from '../types/models.js';
import { AppError } from '../utils/errors.js';

declare module 'fastify' {
    interface FastifyRequest {
        currentUser?: JwtPayload;
    }
}

export async function authenticate(request: FastifyRequest, reply: FastifyReply) {
    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw AppError.unauthorized('Missing or invalid authorization header');
    }

    try {
        const decoded = await request.jwtVerify<JwtPayload>();
        request.currentUser = decoded;
    } catch {
        throw AppError.unauthorized('Invalid or expired token');
    }
}
