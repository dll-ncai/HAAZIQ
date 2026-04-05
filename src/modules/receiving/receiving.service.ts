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
    const where: string[] = ['cd.gp_final_decision IS NOT NULL'];
    const params: any[] = [];
    let idx = 1;

    // Broaden filtering to show everything in the specialist's facility context
    // If a specialist has a department, we highlight those, but show all finalized cases 
    // from the general clinical review pool for that facility or in general.
    if (departmentId) {
        // Show cases matching the department OR cases with NO specified specialty (audit pool)
        where.push(`(
            r.target_facility_department_id IN (SELECT id FROM facility_departments WHERE department_id = $${idx})
            OR
            cd.gp_final_specialty = (SELECT code FROM referral_departments WHERE id = $${idx})
            OR
            cd.gp_final_specialty IS NULL
        )`);
        params.push(departmentId); idx++;
    }

    if (filters.urgency) { 
        where.push(`(r.urgency = $${idx}::referral_urgency OR cd.gp_final_decision = 'emergency')`); 
        params.push(filters.urgency); idx++; 
    }
    
    if (filters.status) {
        if (filters.status === 'pending_review') {
            where.push(`cd.specialist_feedback_status = 'pending'`);
        } else if (filters.status === 'completed') {
            where.push(`cd.specialist_feedback_status = 'completed'`);
        }
    }

    console.log(`[getInbox] Fetching for facilityId: ${facilityId}, departmentId: ${departmentId}`);
    const { rows: countRows } = await query<{ count: string }>(
        `SELECT COUNT(*) as count 
         FROM clinical_dispositions cd
         JOIN visits v ON v.id = cd.visit_id
         LEFT JOIN referrals r ON r.visit_id = v.id
         WHERE ${where.join(' AND ')}`,
        params
    );
    console.log(`[getInbox] Found ${countRows[0].count} total results.`);

    params.push(limit, offset);
    const { rows } = await query(
        `SELECT 
            v.id as visit_id,
            cd.gp_final_decision,
            cd.gp_final_reason,
            cd.gp_final_specialty,
            cd.specialist_feedback_status,
            cd.gp_final_decision_timestamp as decision_date,
            p.mrn as patient_mrn, 
            p.first_name || ' ' || p.last_name as patient_name,
            p.age_years, p.gender,
            r.id as referral_id,
            r.urgency as referral_urgency,
            r.status as referral_status,
            rd.name as target_department,
            sp.full_name as referring_doctor,
            fac.name as referring_facility
         FROM clinical_dispositions cd
         JOIN visits v ON v.id = cd.visit_id
         JOIN patients p ON p.id = v.patient_id
         LEFT JOIN referrals r ON r.visit_id = v.id
         LEFT JOIN facility_departments fd ON fd.id = r.target_facility_department_id
         LEFT JOIN referral_departments rd ON rd.id = fd.department_id
         LEFT JOIN staff_profiles sp ON sp.user_id = v.doctor_id
         LEFT JOIN facilities fac ON fac.id = v.facility_id
         WHERE ${where.join(' AND ')}
         ORDER BY cd.gp_final_decision_timestamp DESC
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
