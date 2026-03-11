import { query } from '../../db/pool.js';
import { AppError } from '../../utils/errors.js';
import type { AiServiceName } from './ai.config.js';

interface LogInput {
    visitId: string;
    patientId: string;
    doctorId: string | null;
    serviceName: AiServiceName;
    modelVersion: string;
    inputData: unknown;
    outputData: unknown;
    confidence: number;
    latencyMs: number;
    errorMessage?: string;
}

export async function logAiInteraction(input: LogInput): Promise<string> {
    const { rows } = await query<{ id: string }>(
        `INSERT INTO ai_interactions
       (visit_id, patient_id, doctor_id, service_name, model_version,
        input_data, output_data, confidence, latency_ms, error_message)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     RETURNING id`,
        [
            input.visitId, input.patientId, input.doctorId,
            input.serviceName, input.modelVersion,
            JSON.stringify(input.inputData), JSON.stringify(input.outputData),
            input.confidence, input.latencyMs, input.errorMessage || null,
        ]
    );

    // Increment model version call counter
    await query(
        `UPDATE ai_model_versions SET total_calls = total_calls + 1, updated_at = now()
     WHERE service_name = $1 AND version = $2`,
        [input.serviceName, input.modelVersion]
    );

    return rows[0].id;
}

export async function actionAiInteraction(
    interactionId: string,
    action: 'accepted' | 'overridden' | 'dismissed',
    userId: string,
    overrideReason?: string
) {
    const { rows } = await query(
        'SELECT id, action FROM ai_interactions WHERE id = $1',
        [interactionId]
    );
    if (rows.length === 0) throw AppError.notFound('AI interaction');
    if (rows[0].action !== 'pending') throw AppError.unprocessable('Interaction already actioned');

    await query(
        `UPDATE ai_interactions SET action = $1::ai_action, override_reason = $2,
     actioned_by = $3, actioned_at = now() WHERE id = $4`,
        [action, overrideReason || null, userId, interactionId]
    );

    return { id: interactionId, action, actioned_at: new Date().toISOString() };
}

export async function getInteractionsByVisit(visitId: string) {
    const { rows } = await query(
        `SELECT id, service_name, model_version, output_data, confidence, action,
            override_reason, latency_ms, error_message, created_at
     FROM ai_interactions WHERE visit_id = $1 ORDER BY created_at DESC`,
        [visitId]
    );
    return rows;
}

export async function getInteractionById(id: string) {
    const { rows } = await query('SELECT * FROM ai_interactions WHERE id = $1', [id]);
    if (rows.length === 0) throw AppError.notFound('AI interaction');
    return rows[0];
}

export async function getAiAnalytics(dateFrom: string, dateTo: string) {
    const { rows: byService } = await query(
        `SELECT service_name,
            COUNT(*) as total_calls,
            AVG(confidence)::decimal(3,2) as avg_confidence,
            AVG(latency_ms)::int as avg_latency_ms,
            COUNT(CASE WHEN action = 'accepted' THEN 1 END) as accepted,
            COUNT(CASE WHEN action = 'overridden' THEN 1 END) as overridden,
            COUNT(CASE WHEN action = 'dismissed' THEN 1 END) as dismissed,
            COUNT(CASE WHEN action = 'pending' THEN 1 END) as pending
     FROM ai_interactions
     WHERE created_at >= $1 AND created_at <= $2
     GROUP BY service_name`,
        [dateFrom, dateTo]
    );

    const acceptance: Record<string, number> = {};
    byService.forEach((row: any) => {
        const acted = Number(row.accepted) + Number(row.overridden) + Number(row.dismissed);
        acceptance[row.service_name] = acted > 0 ? Number(row.accepted) / acted : 0;
    });

    return { period: { from: dateFrom, to: dateTo }, by_service: byService, acceptance_rates: acceptance };
}
