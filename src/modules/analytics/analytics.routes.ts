import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import { analyticsQuerySchema, type AnalyticsQueryInput } from './analytics.schema.js';
import * as analyticsService from './analytics.service.js';

// Helper to handle CSV export vs JSON response
function sendAnalyticsResponse(reply: any, data: any, exportFmt: string | undefined, csvData: any[], csvFilename: string, headerMap?: Record<string, string>) {
    if (exportFmt === 'csv') {
        reply.header('Content-Type', 'text/csv');
        reply.header('Content-Disposition', `attachment; filename="${csvFilename}"`);
        return reply.send(analyticsService.toCSV(csvData, headerMap));
    }
    return reply.send({ data });
}

export async function analyticsRoutes(app: FastifyInstance) {
    // Common pre-handler: require auth and either admin or DHO role (assuming admin covers DHO for now)
    const handlers = [authenticate, requireRole('admin')];

    app.get('/analytics/stats', { preHandler: handlers }, async (request, reply) => {
        const qs = analyticsQuerySchema.parse(request.query);
        const result = await analyticsService.getStats(qs);
        return reply.send({ data: result });
    });

    app.get('/analytics/referrals', { preHandler: handlers }, async (request, reply) => {
        const qs = analyticsQuerySchema.parse(request.query);
        const result = await analyticsService.getReferralAnalytics(qs);
        // If exporting CSV, export the department breakdown as the primary dataset
        return sendAnalyticsResponse(reply, result, qs.export, result.by_department, 'referrals_by_department.csv');
    });

    app.get('/analytics/clinical', { preHandler: handlers }, async (request, reply) => {
        const qs = analyticsQuerySchema.parse(request.query);
        const result = await analyticsService.getClinicalAnalytics(qs);
        return sendAnalyticsResponse(reply, result, qs.export, result.triage_distribution, 'triage_distribution.csv');
    });

    app.get('/analytics/ai-performance', { preHandler: handlers }, async (request, reply) => {
        const qs = analyticsQuerySchema.parse(request.query);
        const result = await analyticsService.getAiAnalytics(qs);
        return sendAnalyticsResponse(reply, result, qs.export, result.service_performance, 'ai_performance.csv');
    });

    app.get('/analytics/dispositions', { preHandler: handlers }, async (request, reply) => {
        const qs = analyticsQuerySchema.parse(request.query);
        const result = await analyticsService.getDispositionAnalytics(qs);
        return sendAnalyticsResponse(reply, result, qs.export, result.decisions_per_category, 'clinical_dispositions.csv');
    });

    app.get('/analytics/age-stats', { preHandler: handlers }, async (request, reply) => {
        const qs = analyticsQuerySchema.parse(request.query);
        const result = await analyticsService.getPatientAgeStats(qs);
        return reply.send({ data: result });
    });

    app.get('/analytics/vetted-cases', { preHandler: handlers }, async (request, reply) => {
        const qs = analyticsQuerySchema.parse(request.query);
        const result = await analyticsService.getVettedCaseDetails(qs);
        return sendAnalyticsResponse(reply, result, qs.export, result, 'vetted_cases.csv', analyticsService.VETTED_CASES_HEADER_MAP);
    });
}
