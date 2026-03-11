import { query } from '../../db/pool.js';
import { AppError } from '../../utils/errors.js';
import type { AssignReferralInput, ReceivingNoteInput, UpdateReviewStatusInput } from './receiving.schema.js';

/**
 * Get the receiving inbox for a specialist's facility+department.
 * Shows referrals targeted at their facility-department with status in [sent, received, in_review].
 */
export async function getInbox(
    facilityId: string | null, departmentId: string | null,
    filters: Record<string, string>, page: number, limit: number
) {
    const offset = (page - 1) * limit;
    const where: string[] = [`r.status IN ('sent','received','in_review')`];
    const params: any[] = [];
    let idx = 1;

    // Auto-scope to specialist's facility-department
    if (facilityId && departmentId) {
        where.push(`fd.facility_id = (SELECT rf.id FROM referral_facilities rf WHERE rf.id::text = $${idx} LIMIT 1)`);
        params.push(facilityId); idx++;
    }

    if (filters.urgency) { where.push(`r.urgency = $${idx}::referral_urgency`); params.push(filters.urgency); idx++; }
    if (filters.status) { where.push(`r.status = $${idx}::referral_status`); params.push(filters.status); idx++; }

    const { rows: countRows } = await query<{ count: string }>(
        `SELECT COUNT(*) as count FROM referrals r
     JOIN facility_departments fd ON fd.id = r.target_facility_department_id
     WHERE ${where.join(' AND ')}`,
        params
    );

    params.push(limit, offset);
    const { rows } = await query(
        `SELECT r.id, r.urgency, r.status, r.reason, r.created_at,
            p.mrn as patient_mrn, p.first_name || ' ' || p.last_name as patient_name,
            p.age_years, p.gender,
            rd.name as target_department, rf.name as target_facility,
            sp.full_name as referring_doctor,
            fac.name as referring_facility,
            r.receiving_doctor_id,
            rsp.full_name as assigned_doctor
     FROM referrals r
     JOIN patients p ON p.id = r.patient_id
     JOIN facility_departments fd ON fd.id = r.target_facility_department_id
     JOIN referral_departments rd ON rd.id = fd.department_id
     JOIN referral_facilities rf ON rf.id = fd.facility_id
     LEFT JOIN staff_profiles sp ON sp.user_id = r.referring_doctor_id
     LEFT JOIN facilities fac ON fac.id = r.referring_facility_id
     LEFT JOIN staff_profiles rsp ON rsp.user_id = r.receiving_doctor_id
     WHERE ${where.join(' AND ')}
     ORDER BY
       CASE r.urgency WHEN 'emergency' THEN 1 WHEN 'urgent' THEN 2 ELSE 3 END,
       r.created_at
     LIMIT $${idx} OFFSET $${idx + 1}`,
        params
    );

    return { data: rows, total: parseInt(countRows[0].count, 10) };
}

export async function assignToDoctor(referralId: string, input: AssignReferralInput, assignedBy: string) {
    const { rows } = await query('SELECT status FROM referrals WHERE id = $1', [referralId]);
    if (rows.length === 0) throw AppError.notFound('Referral');
    if (!['sent', 'received'].includes(rows[0].status)) throw AppError.unprocessable('Can only assign sent/received referrals');

    await query(
        `UPDATE referrals SET receiving_doctor_id = $1, status = 'received',
     acknowledged_at = COALESCE(acknowledged_at, now()), acknowledged_by = COALESCE(acknowledged_by, $2),
     updated_at = now() WHERE id = $3`,
        [input.doctor_id, assignedBy, referralId]
    );

    return { id: referralId, receiving_doctor_id: input.doctor_id, status: 'received' };
}

export async function addReceivingNote(referralId: string, input: ReceivingNoteInput) {
    const { rows } = await query('SELECT receiving_notes FROM referrals WHERE id = $1', [referralId]);
    if (rows.length === 0) throw AppError.notFound('Referral');

    const existingNotes = rows[0].receiving_notes || '';
    const timestamp = new Date().toISOString();
    const updatedNotes = existingNotes
        ? `${existingNotes}\n\n[${timestamp}]\n${input.note}`
        : `[${timestamp}]\n${input.note}`;

    await query(
        'UPDATE referrals SET receiving_notes = $1, updated_at = now() WHERE id = $2',
        [updatedNotes, referralId]
    );

    return { id: referralId, receiving_notes: updatedNotes };
}

export async function updateReviewStatus(referralId: string, input: UpdateReviewStatusInput) {
    const { rows } = await query('SELECT status FROM referrals WHERE id = $1', [referralId]);
    if (rows.length === 0) throw AppError.notFound('Referral');

    // Enforce valid transitions
    const validTransitions: Record<string, string[]> = {
        sent: ['received'],
        received: ['in_review'],
        in_review: ['evaluated'],
    };
    const current = rows[0].status;
    if (!validTransitions[current]?.includes(input.status)) {
        throw AppError.unprocessable(`Invalid transition: ${current} → ${input.status}`);
    }

    await query(
        `UPDATE referrals SET status = $1::referral_status, updated_at = now() WHERE id = $2`,
        [input.status, referralId]
    );

    return { id: referralId, status: input.status, updated_at: new Date().toISOString() };
}
