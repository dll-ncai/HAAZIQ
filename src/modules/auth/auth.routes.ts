import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../utils/validate.js';
import { loginSchema, createUserSchema, updateUserSchema } from './auth.schema.js';
import * as authService from './auth.service.js';
import { parsePagination, paginatedResult } from '../../utils/pagination.js';

export async function authRoutes(app: FastifyInstance) {
    // ── POST /auth/login ──
    app.post('/auth/login', async (request, reply) => {
        const body = validateBody(loginSchema, request.body);
        const payload = await authService.authenticateUser(body.username, body.password);

        const accessToken = app.jwt.sign(payload, { expiresIn: '15m' });
        const refreshToken = app.jwt.sign({ sub: payload.sub, type: 'refresh' }, { expiresIn: '7d' });

        return reply.status(200).send({
            access_token: accessToken,
            refresh_token: refreshToken,
            expires_in: 900,
            user: {
                id: payload.sub,
                username: payload.username,
                role: payload.role,
                facility_id: payload.facilityId,
                full_name: payload.fullName,
            },
        });
    });

    // ── POST /auth/refresh ──
    app.post('/auth/refresh', async (request, reply) => {
        const { refresh_token } = request.body as { refresh_token: string };
        const decoded = app.jwt.verify<{ sub: string }>(refresh_token);

        // Re-fetch user data for fresh token
        const { rows } = await (await import('../../db/pool.js')).query(
            `SELECT u.id, u.username, r.name as role_name, r.permissions,
              sp.facility_id, sp.department_id, sp.full_name
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN staff_profiles sp ON sp.user_id = u.id
       WHERE u.id = $1 AND u.status = 'active'`,
            [decoded.sub]
        );
        if (rows.length === 0) throw new Error('User not found');

        const u = rows[0];
        const payload = {
            sub: u.id, username: u.username, role: u.role_name,
            facilityId: u.facility_id, departmentId: u.department_id,
            permissions: u.permissions || [], fullName: u.full_name,
        };

        const accessToken = app.jwt.sign(payload, { expiresIn: '15m' });
        return reply.status(200).send({ access_token: accessToken, expires_in: 900 });
    });

    // ── POST /auth/logout ──
    app.post('/auth/logout', { preHandler: [authenticate] }, async (_request, reply) => {
        return reply.status(200).send({ message: 'Logged out successfully' });
    });

    // ── GET /auth/doctors ──
    app.get('/auth/doctors', { preHandler: [authenticate, requireRole('receptionist', 'admin')] }, async (_request, reply) => {
        return reply.status(200).send(await authService.listDoctors());
    });

    // ── GET /auth/users ──
    app.get('/auth/users', { preHandler: [authenticate, requireRole('admin')] }, async (request, reply) => {
        const params = parsePagination(request.query as Record<string, unknown>);
        const result = await authService.listUsers(params.page, params.limit);
        return reply.status(200).send(paginatedResult(result.data, result.total, params));
    });

    // ── POST /auth/users ──
    app.post('/auth/users', { preHandler: [authenticate, requireRole('admin')] }, async (request, reply) => {
        const body = validateBody(createUserSchema, request.body);
        const user = await authService.createUser(body);
        return reply.status(201).send(user);
    });

    // ── PUT /auth/users/:id ──
    app.put<{ Params: { id: string } }>('/auth/users/:id', { preHandler: [authenticate, requireRole('admin')] }, async (request, reply) => {
        const body = validateBody(updateUserSchema, request.body);
        const result = await authService.updateUser(request.params.id, body);
        return reply.status(200).send(result);
    });
}
