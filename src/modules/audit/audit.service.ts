import { query } from '../../db/pool.js';

export async function searchAuditLogs(filters: Record<string, string | undefined>, page: number, limit: number) {
    const offset = (page - 1) * limit;
    const where: string[] = ['1=1'];
    const params: any[] = [];
    let idx = 1;

    if (filters.user_id) { where.push(`user_id = $${idx}`); params.push(filters.user_id); idx++; }
    if (filters.module) { where.push(`module = $${idx}`); params.push(filters.module); idx++; }
    if (filters.action) { where.push(`action = $${idx}::audit_action`); params.push(filters.action); idx++; }
    if (filters.entity_type) { where.push(`entity_type = $${idx}`); params.push(filters.entity_type); idx++; }
    if (filters.date_from) { where.push(`timestamp >= $${idx}`); params.push(filters.date_from); idx++; }
    if (filters.date_to) { where.push(`timestamp <= $${idx}`); params.push(filters.date_to); idx++; }

    const { rows: countRows } = await query<{ count: string }>(
        `SELECT COUNT(*) as count FROM audit_logs WHERE ${where.join(' AND ')}`, params
    );

    params.push(limit, offset);
    const { rows } = await query(
        `SELECT al.id, al.timestamp, al.user_id, al.user_role, al.action, al.module,
            al.entity_type, al.entity_id, al.before_value, al.after_value
     FROM audit_logs al WHERE ${where.join(' AND ')}
     ORDER BY al.timestamp DESC LIMIT $${idx} OFFSET $${idx + 1}`,
        params
    );

    return { data: rows, total: parseInt(countRows[0].count, 10) };
}
