import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import { parsePagination, paginatedResult } from '../../utils/pagination.js';
import * as auditService from './audit.service.js';

export async function auditRoutes(app: FastifyInstance) {
    app.get('/audit-logs', { preHandler: [authenticate, requireRole('admin')] }, async (request, reply) => {
        const qs = request.query as any;
        const params = parsePagination(qs);
        const result = await auditService.searchAuditLogs(qs, params.page, params.limit);
        return reply.send(paginatedResult(result.data, result.total, params));
    });
}
