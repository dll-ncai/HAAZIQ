import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import { config } from './config.js';
import { registerAuditHook } from './middleware/audit.js';
import { AppError } from './utils/errors.js';

// Module routes
import { authRoutes } from './modules/auth/auth.routes.js';
import { patientRoutes } from './modules/patients/patients.routes.js';
import { appointmentRoutes } from './modules/appointments/appointments.routes.js';
import { symptomRoutes } from './modules/symptoms/symptoms.routes.js';
import { vitalRoutes } from './modules/vitals/vitals.routes.js';
import { triageRoutes } from './modules/triage/triage.routes.js';
import { visitRoutes } from './modules/visits/visits.routes.js';
import { referralRoutes } from './modules/referrals/referrals.routes.js';
import { auditRoutes } from './modules/audit/audit.routes.js';
import { aiRoutes } from './modules/ai/ai.routes.js';
import { receivingRoutes } from './modules/receiving/receiving.routes.js';
import { analyticsRoutes } from './modules/analytics/analytics.routes.js';
import { clinicalRoutes } from './modules/clinical/clinical.routes.js';
import { investigationRoutes } from './modules/investigations/investigations.routes.js';
import { observationRoutes } from './modules/observations/observations.routes.js';
import { medicineRoutes } from './modules/medicines/medicines.routes.js';

async function buildApp() {
    const app = Fastify({
        logger: {
            level: config.log.level,
            transport: config.nodeEnv === 'development'
                ? { target: 'pino-pretty', options: { colorize: true } }
                : undefined,
        },
    });

    // ── Plugins ──
    await app.register(cors, {
        origin: true,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        credentials: true
    });
    await app.register(jwt, { secret: config.jwt.secret });

    // ── Error handler ──
    app.setErrorHandler((error, _request, reply) => {
        if (error instanceof AppError) {
            return reply.status(error.statusCode).send({
                error: error.code,
                message: error.message,
                statusCode: error.statusCode,
            });
        }
        app.log.error(error);
        return reply.status(500).send({
            error: 'INTERNAL_ERROR',
            message: config.nodeEnv === 'production' ? 'Internal server error' : (error as Error).message,
            statusCode: 500,
        });
    });

    // ── Health check ──
    app.get('/health', async () => ({ status: 'ok', timestamp: new Date().toISOString(), version: '1.0.0' }));

    // ── API v1 routes ──
    await app.register(async (api) => {
        await api.register(authRoutes);
        await api.register(patientRoutes);
        await api.register(appointmentRoutes);
        await api.register(symptomRoutes);
        await api.register(vitalRoutes);
        await api.register(triageRoutes);
        await api.register(visitRoutes);
        await api.register(referralRoutes);
        await api.register(auditRoutes);
        await api.register(aiRoutes);
        await api.register(receivingRoutes);
        await api.register(analyticsRoutes);
        await api.register(clinicalRoutes);
        await api.register(investigationRoutes);
        await api.register(observationRoutes);
        await api.register(medicineRoutes);
    }, { prefix: '/api/v1' });

    // ── Audit hook ──
    registerAuditHook(app);

    return app;
}

async function start() {
    const app = await buildApp();
    try {
        const address = await app.listen({ port: config.port, host: config.host });
        app.log.info(`🚀 HAAZIQ API running at ${address}`);
    } catch (err) {
        app.log.error(err);
        process.exit(1);
    }
}

start();

export { buildApp };
