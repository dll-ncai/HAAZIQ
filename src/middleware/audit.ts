import type { FastifyInstance } from 'fastify';
import { query } from '../db/pool.js';

/**
 * Register the audit logging hook.
 * Auto-logs all non-GET requests.
 */
export function registerAuditHook(app: FastifyInstance) {
    app.addHook('onResponse', async (request, reply) => {
        // Only log mutating requests that succeeded
        if (request.method === 'GET' || reply.statusCode >= 400) return;

        const user = request.currentUser;
        const url = request.url;
        const module = url.split('/')[3] || 'unknown'; // /api/v1/{module}/...

        const actionMap: Record<string, string> = {
            POST: 'CREATE',
            PUT: 'UPDATE',
            PATCH: 'UPDATE',
            DELETE: 'DELETE',
        };

        try {
            await query(
                `INSERT INTO audit_logs (user_id, user_role, action, module, entity_type, after_value, ip_address, user_agent)
         VALUES ($1, $2, $3::audit_action, $4, $5, $6, $7, $8)`,
                [
                    user?.sub || null,
                    user?.role || null,
                    actionMap[request.method] || 'CREATE',
                    module,
                    module,
                    JSON.stringify(request.body || null),
                    request.ip,
                    request.headers['user-agent'] || null,
                ]
            );
        } catch (err) {
            request.log.error({ err }, 'Audit log write failed');
        }
    });
}
