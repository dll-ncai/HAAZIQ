import { query } from '../../db/pool.js';
import { AppError } from '../../utils/errors.js';
import type { CreateAppointmentInput, UpdateAppointmentInput } from './appointments.schema.js';

export async function createAppointment(input: CreateAppointmentInput, bookedBy: string, facilityId: string) {
    // Double-booking check
    if (input.doctor_id) {
        const { rows: conflicts } = await query(
            `SELECT id FROM appointments
         WHERE doctor_id = $1 AND appointment_date = $2 AND time_slot_start = $3 AND status != 'cancelled'`,
            [input.doctor_id, input.appointment_date, input.time_slot_start]
        );
        if (conflicts.length > 0) throw AppError.conflict('Time slot already booked');
    }

    // Calculate queue position
    let queueQuery = `SELECT MAX(queue_position) as max_pos FROM appointments WHERE appointment_date = $1 AND status IN ('scheduled', 'checked_in')`;
    const queueParams: any[] = [input.appointment_date];
    if (input.doctor_id) {
        queueQuery += ` AND doctor_id = $2`;
        queueParams.push(input.doctor_id);
    }

    const { rows: queueRows } = await query<{ max_pos: string | null }>(queueQuery, queueParams);
    const queuePosition = (parseInt(queueRows[0].max_pos || '0', 10)) + 1;

    const { rows } = await query(
        `INSERT INTO appointments (patient_id, doctor_id, facility_id, appointment_date, time_slot_start, time_slot_end, type, notes, booked_by, queue_position)
     VALUES ($1, $2, $3, $4, $5, $6, $7::appointment_type, $8, $9, $10)
     RETURNING id, patient_id, doctor_id, appointment_date, time_slot_start, status, queue_position`,
        [input.patient_id, input.doctor_id || null, facilityId, input.appointment_date, input.time_slot_start, input.time_slot_end, input.type, input.notes, bookedBy, queuePosition]
    );

    return rows[0];
}

export async function getAppointmentById(id: string) {
    const { rows } = await query(
        `SELECT a.*, p.mrn, p.first_name, p.last_name, p.age_years, p.gender
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     WHERE a.id = $1`,
        [id]
    );
    if (rows.length === 0) throw AppError.notFound('Appointment');
    return rows[0];
}

export async function getDoctorSchedule(doctorId: string, date: string) {
    let doctorFilter = '';
    const params: any[] = [date];
    if (doctorId !== 'all') {
        doctorFilter = `AND a.doctor_id = $2`;
        params.push(doctorId);
    }

    const { rows } = await query(
        `SELECT a.time_slot_start as start, a.time_slot_end as end, a.status, p.id as patient_id,
            p.mrn as patient_mrn, p.first_name || ' ' || p.last_name as patient_name, a.type, a.id 
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     WHERE a.appointment_date = $1 AND p.is_active = true ${doctorFilter}
     ORDER BY a.time_slot_start`,
        params
    );
    return { doctor_id: doctorId, date, slots: rows };
}

export async function getDoctorQueue(doctorId: string, date: string, facilityId: string) {
    const params: any[] = [date, facilityId];
    let doctorFilter = '';

    if (doctorId !== 'all') {
        doctorFilter = `AND COALESCE(v_doctor_id, doctor_id) = $3`;
        params.push(doctorId);
    }

    const { rows } = await query(
        `WITH current_visits AS (
            SELECT DISTINCT ON (appointment_id) *
            FROM visits
            ORDER BY appointment_id, created_at DESC
        ),
        unique_appointments AS (
            SELECT DISTINCT ON (a.id)
                a.id, a.patient_id, a.queue_position as position, p.mrn as patient_mrn,
                p.first_name || ' ' || p.last_name as patient_name,
                a.doctor_id,
                COALESCE(t.final_priority, a.priority) as priority,
                COALESCE(v.status::text, a.status::text) as status,
                EXTRACT(EPOCH FROM (now() - COALESCE(v.created_at, a.created_at))) / 60 as wait_minutes,
                v.emergency_override,
                v.id as visit_id,
                v.chief_complaint,
                t.created_at as triage_date,
                v.doctor_id as v_doctor_id
            FROM appointments a
            JOIN patients p ON p.id = a.patient_id
            LEFT JOIN current_visits v ON v.appointment_id = a.id
            LEFT JOIN triage_assessments t ON t.visit_id = v.id
            WHERE a.appointment_date = $1 AND p.is_active = true AND a.facility_id = $2
              AND COALESCE(v.status::text, a.status::text) NOT IN ('cancelled', 'completed', 'no_show', 'closed', 'managed_at_bhu', 'referred', 'referral_received', 'referral_reviewed')
            ORDER BY a.id, t.created_at DESC NULLS LAST
        )
        SELECT * FROM unique_appointments
        WHERE 1=1 ${doctorFilter}
        ORDER BY emergency_override DESC NULLS LAST, priority ASC NULLS LAST, position ASC`,
        params
    );
    return { queue: rows };
}

export async function getDoctorCompletedConsultations(doctorId: string, facilityId: string, limit = 50) {
    const { rows } = await query(
        `SELECT v.id as visit_id, v.chief_complaint, v.diagnosis, v.status, v.completed_at, v.visit_date,
            p.mrn as patient_mrn, p.first_name || ' ' || p.last_name as patient_name
         FROM visits v
         JOIN patients p ON p.id = v.patient_id
         WHERE v.doctor_id = $1 AND v.facility_id = $2 AND p.is_active = true
           AND v.status IN ('closed', 'managed_at_bhu', 'referred')
         ORDER BY COALESCE(v.completed_at, v.visit_date) DESC
         LIMIT $3`,
        [doctorId, facilityId, limit]
    );
    return { consultations: rows };
}

export async function getDoctorStats(doctorId: string, date: string, facilityId: string) {
    const params: any[] = [date, facilityId];
    let doctorFilter = '';

    if (doctorId !== 'all') {
        doctorFilter = `AND COALESCE(v.doctor_id, a.doctor_id) = $3`;
        params.push(doctorId);
    }

    const { rows } = await query(
        `WITH current_visits AS (
            SELECT DISTINCT ON (appointment_id) *
            FROM visits
            ORDER BY appointment_id, created_at DESC
        ),
        queue_stats AS (
            SELECT 
                a.id,
                COALESCE(v.status::text, a.status::text) as status,
                v.doctor_id as v_doctor_id,
                a.doctor_id as a_doctor_id
            FROM appointments a
            JOIN patients p ON p.id = a.patient_id
            LEFT JOIN current_visits v ON v.appointment_id = a.id
            WHERE a.appointment_date = $1 AND p.is_active = true AND a.facility_id = $2
              ${doctorFilter}
        )
        SELECT 
            COUNT(*) FILTER (WHERE status NOT IN ('cancelled', 'completed', 'no_show', 'closed', 'managed_at_bhu', 'referred', 'referral_received', 'referral_reviewed')) as waiting_count,
            COUNT(*) FILTER (WHERE status IN ('completed', 'closed', 'managed_at_bhu', 'referred')) as completed_count
        FROM queue_stats`,
        params
    );

    const s = rows[0] || { waiting_count: 0, completed_count: 0 };
    return {
        waitingCount: parseInt(s.waiting_count || '0'),
        completedToday: parseInt(s.completed_count || '0')
    };
}

export async function updateAppointment(id: string, input: UpdateAppointmentInput) {
    const sets: string[] = [];
    const params: any[] = [];
    let idx = 1;

    if (input.appointment_date) { sets.push(`appointment_date = $${idx}`); params.push(input.appointment_date); idx++; }
    if (input.time_slot_start) { sets.push(`time_slot_start = $${idx}`); params.push(input.time_slot_start); idx++; }
    if (input.time_slot_end) { sets.push(`time_slot_end = $${idx}`); params.push(input.time_slot_end); idx++; }
    if (input.status) { sets.push(`status = $${idx}:: appointment_status`); params.push(input.status); idx++; }
    if (input.notes) { sets.push(`notes = $${idx}`); params.push(input.notes); idx++; }
    if (sets.length === 0) throw AppError.badRequest('Nothing to update');

    sets.push(`updated_at = now()`);
    params.push(id);
    await query(`UPDATE appointments SET ${sets.join(', ')} WHERE id = $${idx}`, params);
    return { id, status: input.status, updated_at: new Date().toISOString() };
}


export async function cancelAppointment(id: string) {
    await query(`UPDATE appointments SET status = 'cancelled', updated_at = now() WHERE id = $1`, [id]);
    return { id, status: 'cancelled' };
}

export async function overrideTriagePriority(appointmentId: string, visitId: string, newPriority: string, reason: string, userId: string) {
    return await query('BEGIN').then(async () => {
        try {
            // Get old priority for audit
            const { rows: current } = await query(`SELECT priority FROM appointments WHERE id = $1`, [appointmentId]);
            const oldPriority = current[0]?.priority;

            // Update appointments table
            await query(
                `UPDATE appointments SET priority = $1, updated_at = now() WHERE id = $2`,
                [newPriority, appointmentId]
            );

            // Update triage_assessments if visit exists
            if (visitId) {
                await query(
                    `UPDATE triage_assessments SET final_priority = $1, updated_at = now() WHERE visit_id = $2`,
                    [newPriority, visitId]
                );
            }

            // Log change
            await query(
                `INSERT INTO priority_audit_logs (appointment_id, visit_id, previous_priority, new_priority, changed_by, change_reason)
                 VALUES ($1, $2, $3, $4, $5, $6)`,
                [appointmentId, visitId || null, oldPriority, newPriority, userId, reason]
            );

            await query('COMMIT');
            return { success: true };
        } catch (err) {
            await query('ROLLBACK');
            throw err;
        }
    });
}

export async function getPriorityHistory(appointmentId: string) {
    const { rows } = await query(
        `SELECT l.*, u.full_name as changed_by_name
         FROM priority_audit_logs l
         LEFT JOIN users u ON u.id = l.changed_by
         WHERE l.appointment_id = $1
         ORDER BY l.created_at DESC`,
        [appointmentId]
    );
    return rows;
}
