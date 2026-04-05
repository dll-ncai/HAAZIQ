import { query, transaction } from '../../db/pool.js';
import { AppError } from '../../utils/errors.js';
import { buildHandoffSummary } from './referrals.handoff.js';
import { generateReferralLetter } from '../ai/services/referral-letter.service.js';
import type { CreateReferralInput, UpdateReferralInput, ReferralFeedbackInput, CloseReferralInput } from './referrals.schema.js';

export async function createReferral(input: CreateReferralInput, doctorId: string, facilityId: string) {
    return transaction(async (client) => {
        // 1. Get visit context
        const { rows: vRows } = await client.query(
            `SELECT p.id as patient_id, v.facility_id
             FROM visits v
             JOIN patients p ON p.id = v.patient_id
             WHERE v.id = $1`,
            [input.visit_id]
        );
        if (vRows.length === 0) throw AppError.notFound('Visit not found');
        const visit = vRows[0];

        // 2. Validate target
        const { rows: target } = await client.query(
            `SELECT rd.name as dept_name, rf.name as facility_name
             FROM facility_departments fd
             JOIN referral_departments rd ON rd.id = fd.department_id
             JOIN referral_facilities rf ON rf.id = fd.facility_id
             WHERE fd.id = $1`,
            [input.target_facility_department_id]
        );
        if (target.length === 0) throw AppError.notFound('Target destination not found');

        // 3. Create referral record
        const { rows: refRows } = await client.query(
            `INSERT INTO referrals (
                visit_id, patient_id, referring_doctor_id, referring_facility_id,
                target_facility_department_id, urgency, reason, icd10_code, status
            ) VALUES ($1, $2, $3, $4, $5, $6::referral_urgency, $7, $8, 'created')
            RETURNING id, created_at`,
            [
                input.visit_id, visit.patient_id, doctorId, visit.facility_id,
                input.target_facility_department_id, input.urgency, input.reason,
                input.icd10_code || null
            ]
        );
        const ref = refRows[0];

        // 4. Build handoff snapshot (passed client explicitly)
        await buildHandoffSummary(
            input.visit_id, ref.id, input.urgency, input.reason, doctorId,
            input.pregnancy_context, input.response_to_treatment, client
        );

        // 5. Generate AI draft
        const aiDraft = await generateReferralLetter(ref.id, client);

        // 6. Update with draft
        await client.query(
            `UPDATE referrals SET ai_narrative_draft = $1, updated_at = now() WHERE id = $2`,
            [aiDraft.letter_text, ref.id]
        );

        return {
            id: ref.id,
            visit_id: input.visit_id,
            patient_id: visit.patient_id,
            target_department: target[0].dept_name,
            target_facility: target[0].facility_name,
            urgency: input.urgency,
            status: 'created',
            created_at: ref.created_at,
            ai_narrative_draft: aiDraft.letter_text
        };
    });
}

export async function sendReferral(id: string, aiNarrativeDraft: string, doctorId: string) {
    const { rows } = await query('SELECT status, referring_doctor_id FROM referrals WHERE id = $1', [id]);
    if (rows.length === 0) throw AppError.notFound('Referral');
    if (rows[0].status !== 'created') throw AppError.unprocessable('Can only send created referrals');
    if (rows[0].referring_doctor_id !== doctorId) throw AppError.forbidden('Not the referring doctor');

    await transaction(async (client) => {
        await client.query(
            `UPDATE referrals SET status = 'sent', ai_narrative_draft = $1, updated_at = now() WHERE id = $2`,
            [aiNarrativeDraft, id]
        );

        await client.query(
            `UPDATE visits SET status = 'referred' WHERE id = (SELECT visit_id FROM referrals WHERE id = $1)`,
            [id]
        );
    });

    return { id, status: 'sent', sent_at: new Date().toISOString() };
}

export async function updateReferral(id: string, input: UpdateReferralInput, doctorId: string) {
    const { rows: existing } = await query('SELECT status, referring_doctor_id FROM referrals WHERE id = $1', [id]);
    if (existing.length === 0) throw AppError.notFound('Referral');
    if (existing[0].status !== 'created') throw AppError.unprocessable('Can only edit created referrals');
    if (existing[0].referring_doctor_id !== doctorId) throw AppError.forbidden('Not the referring doctor');

    const sets: string[] = [];
    const params: any[] = [];
    let idx = 1;
    if (input.urgency) { sets.push(`urgency = $${idx}::referral_urgency`); params.push(input.urgency); idx++; }
    if (input.reason) { sets.push(`reason = $${idx}`); params.push(input.reason); idx++; }
    if (input.target_facility_department_id) { sets.push(`target_facility_department_id = $${idx}`); params.push(input.target_facility_department_id); idx++; }
    sets.push('updated_at = now()');
    params.push(id);
    await query(`UPDATE referrals SET ${sets.join(', ')} WHERE id = $${idx}`, params);
    return { id, updated_at: new Date().toISOString() };
}

export async function listReferrals(filters: Record<string, string>, page: number, limit: number) {
    const offset = (page - 1) * limit;
    const where: string[] = ['1=1'];
    const params: any[] = [];
    let idx = 1;

    if (filters.status) {
        const statuses = filters.status.split(',');
        const placeholders = statuses.map((_, i) => `$${idx + i}::referral_status`).join(',');
        where.push(`r.status IN (${placeholders})`);
        params.push(...statuses);
        idx += statuses.length;
    }
    if (filters.urgency) { where.push(`r.urgency = $${idx}::referral_urgency`); params.push(filters.urgency); idx++; }
    if (filters.doctor_id) { where.push(`r.referring_doctor_id = $${idx}`); params.push(filters.doctor_id); idx++; }
    if (filters.target_facility_id) { where.push(`fd.facility_id = $${idx}`); params.push(filters.target_facility_id); idx++; }

    const { rows: countRows } = await query<{ count: string }>(
        `SELECT COUNT(*) as count 
         FROM referrals r 
         JOIN facility_departments fd ON fd.id = r.target_facility_department_id
         WHERE ${where.join(' AND ')}`, params
    );

    params.push(limit, offset);
    const { rows } = await query(
        `SELECT r.id, r.visit_id, r.urgency, r.status, r.created_at,
            p.mrn as patient_mrn, p.first_name || ' ' || p.last_name as patient_name,
            rd.name as target_department, rf.name as target_facility,
            sp.full_name as referring_doctor,
            fb.clinical_feedback as specialist_feedback
         FROM referrals r
         JOIN patients p ON p.id = r.patient_id
         JOIN facility_departments fd ON fd.id = r.target_facility_department_id
         JOIN referral_departments rd ON rd.id = fd.department_id
         JOIN referral_facilities rf ON rf.id = fd.facility_id
         LEFT JOIN staff_profiles sp ON sp.user_id = r.referring_doctor_id
         LEFT JOIN referral_feedback fb ON fb.referral_id = r.id
         WHERE ${where.join(' AND ')}
         ORDER BY r.created_at DESC LIMIT $${idx} OFFSET $${idx + 1}`,
        params
    );

    return { data: rows, total: parseInt(countRows[0].count, 10) };
}

export async function getReferralById(id: string) {
    const { rows } = await query(
        `SELECT r.*, rd.name as target_department, rf.name as target_facility,
            sp.full_name as referring_doctor, f.name as referring_facility
     FROM referrals r
     JOIN facility_departments fd ON fd.id = r.target_facility_department_id
     JOIN referral_departments rd ON rd.id = fd.department_id
     JOIN referral_facilities rf ON rf.id = fd.facility_id
     LEFT JOIN staff_profiles sp ON sp.user_id = r.referring_doctor_id
     LEFT JOIN facilities f ON f.id = r.referring_facility_id
     WHERE r.id = $1`,
        [id]
    );
    if (rows.length === 0) throw AppError.notFound('Referral');

    const { rows: handoff } = await query('SELECT * FROM referral_handoff_summaries WHERE referral_id = $1', [id]);
    const { rows: feedback } = await query('SELECT * FROM referral_feedback WHERE referral_id = $1', [id]);

    return { ...rows[0], handoff_summary: handoff[0] || null, feedback: feedback[0] || null };
}

export async function acknowledgeReferral(id: string, userId: string) {
    const { rows } = await query('SELECT status FROM referrals WHERE id = $1', [id]);
    if (rows.length === 0) throw AppError.notFound('Referral');
    if (rows[0].status !== 'sent') throw AppError.unprocessable('Can only acknowledge sent referrals');

    await query(
        `UPDATE referrals SET status = 'received', acknowledged_at = now(), acknowledged_by = $1, updated_at = now() WHERE id = $2`,
        [userId, id]
    );
    return { id, status: 'received', acknowledged_at: new Date().toISOString() };
}

export async function submitFeedback(id: string, input: ReferralFeedbackInput, userId: string) {
    const { rows } = await query('SELECT status FROM referrals WHERE id = $1', [id]);
    if (rows.length === 0) throw AppError.notFound('Referral');
    if (!['received', 'reviewed'].includes(rows[0].status)) throw AppError.unprocessable('Referral not in reviewable state');

    const { rows: existing } = await query('SELECT id FROM referral_feedback WHERE referral_id = $1', [id]);
    if (existing.length > 0) throw AppError.conflict('Feedback already submitted');

    await query(
        `INSERT INTO referral_feedback (referral_id, rated_by, quality_rating, history_adequate, management_adequate, clinical_feedback, improvement_suggestions)
     VALUES ($1, $2, $3::referral_quality, $4, $5, $6, $7)`,
        [id, userId, input.quality_rating, input.history_adequate, input.management_adequate, input.clinical_feedback, input.improvement_suggestions]
    );

    await query(`UPDATE referrals SET status = 'reviewed', evaluated_at = now(), updated_at = now() WHERE id = $1`, [id]);
    return { referral_id: id, quality_rating: input.quality_rating, rated_at: new Date().toISOString() };
}

export async function closeReferral(id: string, input: CloseReferralInput, userId: string) {
    const { rows } = await query('SELECT status FROM referrals WHERE id = $1', [id]);
    if (rows.length === 0) throw AppError.notFound('Referral');

    // Require feedback before close
    const { rows: fb } = await query('SELECT id FROM referral_feedback WHERE referral_id = $1', [id]);
    if (fb.length === 0) throw AppError.unprocessable('Feedback must be submitted before closing');

    await query(
        `INSERT INTO referral_outcomes (referral_id, outcome_type, outcome_details, treating_doctor_id, treatment_summary, follow_up_plan)
     VALUES ($1, $2, $3, $4, $5, $6)`,
        [id, input.outcome_type, input.outcome_details, userId, input.treatment_summary, input.follow_up_plan]
    );

    await query(`UPDATE referrals SET status = 'closed', closed_at = now(), updated_at = now() WHERE id = $1`, [id]);
    return { id, status: 'closed', closed_at: new Date().toISOString() };
}

export async function getReferralAnalytics(dateFrom: string, dateTo: string) {
    const { rows: totals } = await query(
        `SELECT COUNT(*) as total,
            COUNT(CASE WHEN status = 'evaluated' OR status = 'closed' THEN 1 END) as evaluated
     FROM referrals WHERE created_at >= $1 AND created_at <= $2`,
        [dateFrom, dateTo]
    );

    const { rows: quality } = await query(
        `SELECT quality_rating, COUNT(*) as count
     FROM referral_feedback rf JOIN referrals r ON r.id = rf.referral_id
     WHERE r.created_at >= $1 AND r.created_at <= $2
     GROUP BY quality_rating`,
        [dateFrom, dateTo]
    );

    const { rows: byDept } = await query(
        `SELECT rd.name as department, COUNT(*) as total,
            COUNT(CASE WHEN rf.quality_rating = 'accurate' THEN 1 END)::float / NULLIF(COUNT(rf.id),0) as accuracy_rate
     FROM referrals r
     JOIN facility_departments fd ON fd.id = r.target_facility_department_id
     JOIN referral_departments rd ON rd.id = fd.department_id
     LEFT JOIN referral_feedback rf ON rf.referral_id = r.id
     WHERE r.created_at >= $1 AND r.created_at <= $2
     GROUP BY rd.name`,
        [dateFrom, dateTo]
    );

    const qualityDist: Record<string, number> = {};
    quality.forEach((q: any) => { qualityDist[q.quality_rating] = parseInt(q.count, 10); });

    return {
        period: { from: dateFrom, to: dateTo },
        total_referrals: parseInt(totals[0].total, 10),
        evaluated: parseInt(totals[0].evaluated, 10),
        quality_distribution: qualityDist,
        by_department: byDept,
    };
}

export async function getReferralDestinations() {
    const { rows } = await query(
        `SELECT fd.id, rf.name as facility_name, rd.name as department_name, rf.type as facility_type
         FROM facility_departments fd
         JOIN referral_facilities rf ON rf.id = fd.facility_id
         JOIN referral_departments rd ON rd.id = fd.department_id
         WHERE fd.accepts_referrals = true
         ORDER BY rf.name, rd.name`
    );
    return rows;
}

// ═══════════════════════════════════════════════
// FEEDBACK CLASSIFICATION
// ═══════════════════════════════════════════════

const CLASSIFICATION_KEYWORDS: Record<string, string[]> = {
    accurate: [
        'well-documented', 'appropriate referral', 'correct diagnosis', 'timely',
        'thorough', 'accurate', 'confirmed', 'validated', 'excellent', 'correct',
    ],
    delayed: [
        'late', 'delayed', 'too slow', 'overdue', 'should have been earlier',
        'waited too long', 'timing', 'slow referral', 'late presentation',
    ],
    unnecessary: [
        'unnecessary', 'not needed', 'could have managed', 'primary care level',
        'overcautious', 'did not require specialist', 'routine case', 'no intervention needed',
    ],
    insufficient_information: [
        'incomplete', 'missing information', 'insufficient', 'no vitals', 'no history',
        'inadequate documentation', 'lacking details', 'needs more data', 'unclear reason',
    ],
};

/**
 * Rule-based classifier — deterministic and auditable.
 * Scores feedback text against keyword lists for each classification.
 */
export function classifyFeedbackText(feedbackText: string): { classification: string; confidence: number; matched_keywords: string[] } {
    const lower = feedbackText.toLowerCase();
    const scores: Record<string, { score: number; keywords: string[] }> = {};

    for (const [cls, keywords] of Object.entries(CLASSIFICATION_KEYWORDS)) {
        const matched = keywords.filter(kw => lower.includes(kw));
        scores[cls] = { score: matched.length, keywords: matched };
    }

    // Best match
    const sorted = Object.entries(scores).sort((a, b) => b[1].score - a[1].score);
    const best = sorted[0];
    const totalMatches = sorted.reduce((s, [, v]) => s + v.score, 0);
    const confidence = totalMatches > 0 ? best[1].score / totalMatches : 0;

    return {
        classification: best[1].score > 0 ? best[0] : 'unclassified',
        confidence: Math.round(confidence * 100) / 100,
        matched_keywords: best[1].keywords,
    };
}

export async function getFeedbackAnalytics(dateFrom: string, dateTo: string) {
    const { rows } = await query(
        `SELECT rf.quality_rating, rf.clinical_feedback, rf.improvement_suggestions,
                r.urgency, rd.name as department
         FROM referral_feedback rf
         JOIN referrals r ON r.id = rf.referral_id
         JOIN facility_departments fd ON fd.id = r.target_facility_department_id
         JOIN referral_departments rd ON rd.id = fd.department_id
         WHERE r.created_at >= $1 AND r.created_at <= $2`,
        [dateFrom, dateTo]
    );

    const distribution: Record<string, number> = { accurate: 0, delayed: 0, unnecessary: 0, insufficient_information: 0 };
    const byDepartment: Record<string, Record<string, number>> = {};

    for (const row of rows) {
        const rating = (row as any).quality_rating;
        distribution[rating] = (distribution[rating] || 0) + 1;

        const dept = (row as any).department;
        if (!byDepartment[dept]) byDepartment[dept] = { accurate: 0, delayed: 0, unnecessary: 0, insufficient_information: 0 };
        byDepartment[dept][rating] = (byDepartment[dept][rating] || 0) + 1;

        // Auto-classify feedback text if present
        const feedbackText = `${(row as any).clinical_feedback || ''} ${(row as any).improvement_suggestions || ''}`.trim();
        if (feedbackText) {
            classifyFeedbackText(feedbackText); // available for logging/future use
        }
    }

    return {
        period: { from: dateFrom, to: dateTo },
        total_feedback: rows.length,
        distribution,
        by_department: byDepartment,
    };
}
