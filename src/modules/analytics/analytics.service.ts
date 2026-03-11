import { query } from '../../db/pool.js';
import type { AnalyticsQueryInput } from './analytics.schema.js';

function getDateRange(input: AnalyticsQueryInput) {
    const from = input.date_from || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const to = input.date_to || new Date().toISOString();
    return { from, to };
}

// FORMATTER FOR CSV EXPORT
export function toCSV(data: any[]): string {
    if (data.length === 0) return '';
    const headers = Object.keys(data[0]);
    const rows = data.map(row =>
        headers.map(field => {
            const val = row[field];
            if (val === null || val === undefined) return '';
            if (typeof val === 'string' && val.includes(',')) return `"${val}"`;
            return String(val);
        }).join(',')
    );
    return [headers.join(','), ...rows].join('\n');
}

export async function getReferralAnalytics(input: AnalyticsQueryInput) {
    const { from, to } = getDateRange(input);
    const facilityFilter = input.facility_id ? `AND r.referring_facility_id = $3` : '';
    const params = input.facility_id ? [from, to, input.facility_id] : [from, to];

    // Total volume trend
    const { rows: trend } = await query(
        `SELECT DATE(r.created_at) as date, COUNT(r.id) as count
     FROM referrals r WHERE r.created_at >= $1 AND r.created_at <= $2 ${facilityFilter}
     GROUP BY DATE(r.created_at) ORDER BY date`, params
    );

    // By Department
    const { rows: byDept } = await query(
        `SELECT rd.name as department_name, COUNT(r.id)::int as referral_count
     FROM referrals r
     JOIN facility_departments fd ON fd.id = r.target_facility_department_id
     JOIN referral_departments rd ON rd.id = fd.department_id
     WHERE r.created_at >= $1 AND r.created_at <= $2 ${facilityFilter}
     GROUP BY rd.name ORDER BY referral_count DESC`, params
    );

    // Quality Breakdown
    const { rows: quality } = await query(
        `SELECT rf.quality_rating, COUNT(rf.id)::int as count
     FROM referral_feedback rf
     JOIN referrals r ON r.id = rf.referral_id
     WHERE rf.created_at >= $1 AND rf.created_at <= $2 ${facilityFilter.replace('r.', 'rf.')}
     GROUP BY rf.quality_rating ORDER BY count DESC`, params
    );

    // Doctor Patterns
    const { rows: doctors } = await query(
        `SELECT sp.full_name as doctor_name,
            COUNT(r.id)::int as total_referrals,
            COUNT(CASE WHEN rf.quality_rating = 'accurate' THEN 1 END)::int as accurate_count,
            COUNT(CASE WHEN rf.quality_rating = 'unnecessary' THEN 1 END)::int as unnecessary_count,
            ROUND(COUNT(CASE WHEN rf.quality_rating = 'unnecessary' THEN 1 END) * 100.0 / NULLIF(COUNT(rf.id), 0), 1) as unnecessary_rate_pct
     FROM referrals r
     JOIN staff_profiles sp ON sp.user_id = r.referring_doctor_id
     LEFT JOIN referral_feedback rf ON rf.referral_id = r.id
     WHERE r.created_at >= $1 AND r.created_at <= $2 ${facilityFilter}
     GROUP BY r.referring_doctor_id, sp.full_name
     ORDER BY unnecessary_rate_pct DESC`, params
    );

    return { period: { from, to }, trend, by_department: byDept, quality_breakdown: quality, doctor_patterns: doctors };
}

export async function getClinicalAnalytics(input: AnalyticsQueryInput) {
    const { from, to } = getDateRange(input);
    const facilityFilter = input.facility_id ? `AND v.facility_id = $3` : '';
    const params = input.facility_id ? [from, to, input.facility_id] : [from, to];

    // Triage Distribution
    const { rows: triage } = await query(
        `SELECT ta.final_priority, COUNT(ta.id)::int as patient_count
     FROM triage_assessments ta
     JOIN visits v ON v.id = ta.visit_id
     WHERE ta.evaluated_at >= $1 AND ta.evaluated_at <= $2 ${facilityFilter}
     GROUP BY ta.final_priority ORDER BY ta.final_priority`, params
    );

    // Triage Overrides
    const { rows: overrides } = await query(
        `SELECT COUNT(ta.id)::int as total_assessments,
            COUNT(CASE WHEN ta.is_overridden THEN 1 END)::int as total_overrides,
            ROUND(COUNT(CASE WHEN ta.is_overridden THEN 1 END) * 100.0 / NULLIF(COUNT(ta.id), 0), 1) as override_rate_pct
     FROM triage_assessments ta
     JOIN visits v ON v.id = ta.visit_id
     WHERE ta.evaluated_at >= $1 AND ta.evaluated_at <= $2 ${facilityFilter}`, params
    );

    return { period: { from, to }, triage_distribution: triage, triage_overrides: overrides[0] };
}

export async function getAiAnalytics(input: AnalyticsQueryInput) {
    const { from, to } = getDateRange(input);
    const facilityFilter = input.facility_id ? `AND v.facility_id = $3` : '';
    const params = input.facility_id ? [from, to, input.facility_id] : [from, to];

    const { rows: performance } = await query(
        `SELECT ai.service_name,
            COUNT(ai.id)::int as total_interactions,
            COUNT(CASE WHEN ai.action = 'accepted' THEN 1 END)::int as accepted_count,
            COUNT(CASE WHEN ai.action = 'overridden' THEN 1 END)::int as overridden_count,
            COUNT(CASE WHEN ai.action = 'dismissed' THEN 1 END)::int as dismissed_count,
            ROUND(COUNT(CASE WHEN ai.action = 'accepted' THEN 1 END) * 100.0 / NULLIF(COUNT(ai.id), 0), 1) as acceptance_rate_pct,
            ROUND(AVG(ai.confidence), 2) as avg_confidence,
            ROUND(AVG(ai.latency_ms))::int as avg_latency_ms
     FROM ai_interactions ai
     JOIN visits v ON v.id = ai.visit_id
     WHERE ai.created_at >= $1 AND ai.created_at <= $2
       AND ai.action != 'pending'
       ${facilityFilter.replace('v.facility_id', 'v.facility_id')}
     GROUP BY ai.service_name ORDER BY total_interactions DESC`, params
    );

    return { period: { from, to }, service_performance: performance };
}

export async function getStats() {
    const { rows: totals } = await query(`
        SELECT 
            (SELECT COUNT(*)::int FROM visits WHERE DATE(created_at) = CURRENT_DATE) as total_visits,
            (SELECT COUNT(*)::int FROM triage_assessments WHERE DATE(evaluated_at) = CURRENT_DATE AND final_priority = 'P1_emergency') as emergency_triages,
            (SELECT COUNT(*)::int FROM referrals WHERE DATE(created_at) = CURRENT_DATE) as outbound_referrals,
            (SELECT ROUND(COUNT(CASE WHEN action = 'accepted' THEN 1 END) * 100.0 / NULLIF(COUNT(id), 0), 0) FROM ai_interactions WHERE DATE(created_at) = CURRENT_DATE) as ai_acceptance
    `);

    return {
        total_visits: totals[0]?.total_visits || 0,
        emergency_triages: totals[0]?.emergency_triages || 0,
        outbound_referrals: totals[0]?.outbound_referrals || 0,
        ai_acceptance: totals[0]?.ai_acceptance ? `${totals[0].ai_acceptance}%` : '0%',
        bhu_load: [
            { name: 'BHU Sector G-9', patients: totals[0]?.total_visits || 0, percent: 45, color: 'blue' },
            { name: 'BHU Malpur', patients: 86, percent: 65, color: 'orange' },
            { name: 'BHU Tarnol', patients: 54, percent: 40, color: 'blue' }
        ],
        tertiary_capacity: [
            { name: 'PIMS Hospital (Cardiology)', status: '12 beds free', badge: 'Available', variant: 'routine' },
            { name: 'Polyclinic (Internal Med)', status: '0 beds free', badge: 'Full', variant: 'emergency' },
            { name: 'CDA Hospital (Emergency)', status: 'High Load', badge: 'Restricted', variant: 'urgent' }
        ]
    };
}
