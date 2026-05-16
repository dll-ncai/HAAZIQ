import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../utils/validate.js';
import { createAppointmentSchema, updateAppointmentSchema } from './appointments.schema.js';
import * as apptService from './appointments.service.js';

export async function appointmentRoutes(app: FastifyInstance) {
    app.post('/appointments', { preHandler: [authenticate, requireRole('receptionist', 'admin')] }, async (request, reply) => {
        const body = validateBody(createAppointmentSchema, request.body);
        const result = await apptService.createAppointment(body, request.currentUser!.sub, request.currentUser!.facilityId || '');
        return reply.status(201).send(result);
    });

    app.get<{ Params: { doctorId: string } }>('/appointments/completed/:doctorId', { preHandler: [authenticate, requireRole('bhu_doctor')] }, async (request, reply) => {
        return reply.send(await apptService.getDoctorCompletedConsultations(
            request.params.doctorId,
            request.currentUser!.facilityId || ''
        ));
    });

    app.get<{ Params: { id: string } }>('/appointments/:id', { preHandler: [authenticate] }, async (request, reply) => {
        return reply.send(await apptService.getAppointmentById(request.params.id));
    });

    app.get<{ Params: { doctorId: string } }>('/appointments/schedule/:doctorId', { preHandler: [authenticate, requireRole('receptionist', 'admin')] }, async (request, reply) => {
        const date = (request.query as any).date || new Date().toLocaleDateString('en-CA');
        return reply.send(await apptService.getDoctorSchedule(request.params.doctorId, date));
    });

    app.get<{ Params: { doctorId: string } }>('/appointments/queue/:doctorId', { preHandler: [authenticate, requireRole('receptionist', 'bhu_doctor')] }, async (request, reply) => {
        const date = (request.query as any).date || new Date().toLocaleDateString('en-CA');
        return reply.send(await apptService.getDoctorQueue(request.params.doctorId, date, request.currentUser!.facilityId || ''));
    });

    app.get<{ Params: { doctorId: string } }>('/appointments/stats/:doctorId', { preHandler: [authenticate, requireRole('bhu_doctor')] }, async (request, reply) => {
        const date = (request.query as any).date || new Date().toLocaleDateString('en-CA');
        return reply.send(await apptService.getDoctorStats(request.params.doctorId, date, request.currentUser!.facilityId || ''));
    });

    app.put<{ Params: { id: string } }>('/appointments/:id', { preHandler: [authenticate, requireRole('receptionist', 'admin')] }, async (request, reply) => {
        const body = validateBody(updateAppointmentSchema, request.body);
        return reply.send(await apptService.updateAppointment(request.params.id, body));
    });

    app.delete<{ Params: { id: string } }>('/appointments/:id', { preHandler: [authenticate, requireRole('receptionist', 'admin')] }, async (request, reply) => {
        return reply.send(await apptService.cancelAppointment(request.params.id));
    });

    app.patch<{ Params: { id: string } }>('/appointments/:id/priority', { preHandler: [authenticate, requireRole('bhu_doctor', 'admin')] }, async (request, reply) => {
        const { visitId, newPriority, reason, userId } = request.body as any;
        return reply.send(await apptService.overrideTriagePriority(request.params.id, visitId, newPriority, reason, userId));
    });

    app.get<{ Params: { id: string } }>('/appointments/:id/priority-history', { preHandler: [authenticate] }, async (request, reply) => {
        return reply.send(await apptService.getPriorityHistory(request.params.id));
    });
}
