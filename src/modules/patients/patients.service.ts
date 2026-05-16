import { query } from '../../db/pool.js';
import { AppError } from '../../utils/errors.js';
import { generateMRN } from '../../utils/mrn.js';
import type { CreatePatientInput, UpdatePatientInput, AddAllergyInput, AddChronicConditionInput } from './patients.schema.js';

export async function createPatient(input: CreatePatientInput, registeredBy: string, facilityId: string | null) {
    if (input.cnic) {
        const { rows } = await query('SELECT id, mrn FROM patients WHERE cnic = $1', [input.cnic]);
        if (rows.length > 0) throw AppError.conflict(`Duplicate CNIC — existing MRN: ${rows[0].mrn}`);
    }

    const mrn = await generateMRN();
    const ageYears = input.age_years ?? (input.date_of_birth
        ? Math.floor((Date.now() - new Date(input.date_of_birth).getTime()) / 31557600000)
        : null);

    const { rows } = await query(
        `INSERT INTO patients (mrn, first_name, last_name, cnic, date_of_birth, age_years, gender, blood_group,
                           phone, address, city, emergency_contact_name, emergency_contact_phone,
                           registered_by, facility_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7::gender_type,$8::blood_group_type,$9,$10,$11,$12,$13,$14,$15)
     RETURNING id, mrn, first_name, last_name, created_at`,
        [mrn, input.first_name, input.last_name, input.cnic, input.date_of_birth, ageYears,
            input.gender, input.blood_group || 'unknown', input.phone, input.address,
            input.city || 'Islamabad', input.emergency_contact_name, input.emergency_contact_phone,
            registeredBy, facilityId]
    );

    const patient = rows[0];

    // Handle chronic conditions if provided
    if (input.chronic_conditions && Array.isArray(input.chronic_conditions)) {
        for (const conditionName of input.chronic_conditions) {
            await query(
                `INSERT INTO chronic_conditions (patient_id, condition_name, recorded_by)
                 VALUES ($1, $2, $3)`,
                [patient.id, conditionName, registeredBy]
            );
        }
    }

    return patient;
}

export async function searchPatients(q: string, page: number, limit: number) {
    const offset = (page - 1) * limit;
    const like = `%${q}%`;

    const { rows: countRows } = await query<{ count: string }>(
        `SELECT COUNT(*) as count FROM patients WHERE
     is_active = true AND (mrn ILIKE $1 OR first_name ILIKE $1 OR last_name ILIKE $1 OR cnic ILIKE $1 OR phone ILIKE $1)`,
        [like]
    );

    const { rows } = await query(
        `SELECT id, mrn, first_name, last_name, cnic, gender, age_years, phone
     FROM patients WHERE
     is_active = true AND (mrn ILIKE $1 OR first_name ILIKE $1 OR last_name ILIKE $1 OR cnic ILIKE $1 OR phone ILIKE $1)
     ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
        [like, limit, offset]
    );

    return { data: rows, total: parseInt(countRows[0].count, 10) };
}

export async function getPatientById(id: string) {
    const { rows } = await query(
        `SELECT id, mrn, first_name, last_name, cnic, date_of_birth, age_years, gender,
            blood_group, phone, address, city, emergency_contact_name, emergency_contact_phone
     FROM patients WHERE id = $1`,
        [id]
    );
    if (rows.length === 0) throw AppError.notFound('Patient');

    const { rows: allergies } = await query('SELECT id, allergen, reaction, severity FROM allergies WHERE patient_id = $1', [id]);
    const { rows: conditions } = await query('SELECT id, condition_name, icd10_code, status FROM chronic_conditions WHERE patient_id = $1', [id]);
    const { rows: recentVisits } = await query(
        'SELECT id, visit_date, diagnosis, status FROM visits WHERE patient_id = $1 ORDER BY visit_date DESC LIMIT 10',
        [id]
    );

    return { ...rows[0], allergies, chronic_conditions: conditions, recent_visits: recentVisits };
}

export async function updatePatient(id: string, input: UpdatePatientInput) {
    const sets: string[] = [];
    const params: any[] = [];
    let idx = 1;

    for (const [key, val] of Object.entries(input)) {
        if (val !== undefined) { sets.push(`${key} = $${idx}`); params.push(val); idx++; }
    }
    if (sets.length === 0) throw AppError.badRequest('Nothing to update');

    sets.push(`updated_at = now()`);
    params.push(id);
    await query(`UPDATE patients SET ${sets.join(', ')} WHERE id = $${idx}`, params);
    return { id, updated_at: new Date().toISOString() };
}

export async function deletePatient(id: string) {
    await query(`UPDATE patients SET is_active = false, updated_at = now() WHERE id = $1`, [id]);
    return { id, status: 'deleted' };
}

export async function addAllergy(patientId: string, input: AddAllergyInput, recordedBy: string) {
    const { rows } = await query(
        `INSERT INTO allergies (patient_id, allergen, reaction, severity, recorded_by)
     VALUES ($1, $2, $3, $4::severity_level, $5) RETURNING id, allergen, created_at`,
        [patientId, input.allergen, input.reaction, input.severity, recordedBy]
    );
    return rows[0];
}

export async function addChronicCondition(patientId: string, input: AddChronicConditionInput, recordedBy: string) {
    const { rows } = await query(
        `INSERT INTO chronic_conditions (patient_id, condition_name, icd10_code, diagnosed_date, notes, recorded_by)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, condition_name, status`,
        [patientId, input.condition_name, input.icd10_code, input.diagnosed_date, input.notes, recordedBy]
    );
    return rows[0];
}
