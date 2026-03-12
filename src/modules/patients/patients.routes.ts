import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../utils/validate.js';
import { parsePagination, paginatedResult } from '../../utils/pagination.js';
import { createPatientSchema, updatePatientSchema, addAllergySchema, addChronicConditionSchema } from './patients.schema.js';
import * as patientService from './patients.service.js';

export async function patientRoutes(app: FastifyInstance) {
    // ── POST /patients ──
    app.post('/patients', { preHandler: [authenticate, requireRole('receptionist', 'admin')] }, async (request, reply) => {
        const body = validateBody(createPatientSchema, request.body);
        const result = await patientService.createPatient(body, request.currentUser!.sub, request.currentUser!.facilityId);
        return reply.status(201).send(result);
    });

    // ── GET /patients ──
    app.get('/patients', { preHandler: [authenticate, requireRole('receptionist', 'bhu_doctor', 'admin')] }, async (request, reply) => {
        const qs = request.query as Record<string, string>;
        const params = parsePagination(qs);
        const result = await patientService.searchPatients(qs.q || '', params.page, params.limit);
        return reply.status(200).send(paginatedResult(result.data, result.total, params));
    });

    // ── GET /patients/:id ──
    app.get<{ Params: { id: string } }>('/patients/:id', { preHandler: [authenticate] }, async (request, reply) => {
        const result = await patientService.getPatientById(request.params.id);
        return reply.status(200).send(result);
    });

    // ── PUT /patients/:id ──
    app.put<{ Params: { id: string } }>('/patients/:id', { preHandler: [authenticate, requireRole('receptionist', 'admin')] }, async (request, reply) => {
        const body = validateBody(updatePatientSchema, request.body);
        const result = await patientService.updatePatient(request.params.id, body);
        return reply.status(200).send(result);
    });

    // ── DELETE /patients/:id ──
    app.delete<{ Params: { id: string } }>('/patients/:id', { preHandler: [authenticate, requireRole('receptionist', 'admin')] }, async (request, reply) => {
        const result = await patientService.deletePatient(request.params.id);
        return reply.status(200).send(result);
    });

    // ── POST /patients/:id/allergies ──
    app.post<{ Params: { id: string } }>('/patients/:id/allergies', { preHandler: [authenticate, requireRole('receptionist', 'bhu_doctor')] }, async (request, reply) => {
        const body = validateBody(addAllergySchema, request.body);
        const result = await patientService.addAllergy(request.params.id, body, request.currentUser!.sub);
        return reply.status(201).send(result);
    });

    // ── POST /patients/:id/chronic-conditions ──
    app.post<{ Params: { id: string } }>('/patients/:id/chronic-conditions', { preHandler: [authenticate, requireRole('bhu_doctor')] }, async (request, reply) => {
        const body = validateBody(addChronicConditionSchema, request.body);
        const result = await patientService.addChronicCondition(request.params.id, body, request.currentUser!.sub);
        return reply.status(201).send(result);
    });
}
