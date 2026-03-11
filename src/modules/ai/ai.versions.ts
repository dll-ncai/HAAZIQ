import { query } from '../../db/pool.js';
import { AppError } from '../../utils/errors.js';

export async function registerVersion(
    serviceName: string, modelName: string, version: string,
    provider: string, config: Record<string, unknown>, notes?: string
) {
    const { rows } = await query(
        `INSERT INTO ai_model_versions (service_name, model_name, version, provider, config, notes)
     VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT ON CONSTRAINT uq_service_version DO UPDATE
       SET model_name = $2, provider = $4, config = $5, notes = $6, updated_at = now()
     RETURNING id, service_name, version, is_active`,
        [serviceName, modelName, version, provider, JSON.stringify(config), notes]
    );
    return rows[0];
}

export async function activateVersion(serviceName: string, version: string) {
    // Deactivate current active
    await query(
        `UPDATE ai_model_versions SET is_active = false, updated_at = now()
     WHERE service_name = $1 AND is_active = true`,
        [serviceName]
    );
    // Activate the desired one
    const { rows } = await query(
        `UPDATE ai_model_versions SET is_active = true, activated_at = now(), updated_at = now()
     WHERE service_name = $1 AND version = $2 RETURNING id, service_name, version`,
        [serviceName, version]
    );
    if (rows.length === 0) throw AppError.notFound('Model version');
    return rows[0];
}

export async function getActiveVersion(serviceName: string): Promise<string> {
    const { rows } = await query<{ version: string }>(
        `SELECT version FROM ai_model_versions WHERE service_name = $1 AND is_active = true`,
        [serviceName]
    );
    return rows.length > 0 ? rows[0].version : 'mock-v1.0';
}

export async function listVersions(serviceName?: string) {
    const where = serviceName ? 'WHERE service_name = $1' : '';
    const params = serviceName ? [serviceName] : [];
    const { rows } = await query(
        `SELECT id, service_name, model_name, version, provider, is_active,
            accuracy_rate, total_calls, avg_latency_ms, activated_at, created_at
     FROM ai_model_versions ${where} ORDER BY service_name, created_at DESC`,
        params
    );
    return rows;
}
