import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../utils/validate.js';
import { parsePagination, paginatedResult } from '../../utils/pagination.js';
import { assignReferralSchema, receivingNoteSchema, updateReviewStatusSchema } from './receiving.schema.js';
import * as receivingService from './receiving.service.js';

export async function receivingRoutes(app: FastifyInstance) {
    // ── GET /receiving/inbox ──
    app.get('/receiving/inbox',
        { preHandler: [authenticate, requireRole('specialist')] },
        async (request, reply) => {
            const qs = request.query as any;
            const user = request.currentUser!;
            const params = parsePagination(qs);
            const result = await receivingService.getInbox(
                user.facilityId, user.departmentId,
                { urgency: qs.urgency, status: qs.status },
                params.page, params.limit
            );
            return reply.send(paginatedResult(result.data, result.total, params));
        }
    );

    // ── POST /receiving/:id/assign ──
    app.post<{ Params: { id: string } }>('/receiving/:id/assign',
        { preHandler: [authenticate, requireRole('specialist')] },
        async (request, reply) => {
            const body = validateBody(assignReferralSchema, request.body);
            return reply.send(await receivingService.assignToDoctor(request.params.id, body, request.currentUser!.sub));
        }
    );

    // ── POST /receiving/:id/notes ──
    app.post<{ Params: { id: string } }>('/receiving/:id/notes',
        { preHandler: [authenticate, requireRole('specialist')] },
        async (request, reply) => {
            const body = validateBody(receivingNoteSchema, request.body);
            return reply.send(await receivingService.addReceivingNote(request.params.id, body));
        }
    );

    // ── PUT /receiving/:id/status ──
    app.put<{ Params: { id: string } }>('/receiving/:id/status',
        { preHandler: [authenticate, requireRole('specialist')] },
        async (request, reply) => {
            const body = validateBody(updateReviewStatusSchema, request.body);
            return reply.send(await receivingService.updateReviewStatus(request.params.id, body));
        }
    );
}
