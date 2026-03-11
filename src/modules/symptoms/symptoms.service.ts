import { query } from '../../db/pool.js';
import type { CreateSymptomsInput } from './symptoms.schema.js';

export async function recordSymptoms(visitId: string, patientId: string, input: CreateSymptomsInput, recordedBy: string) {
    const results = [];
    for (const s of input.symptoms) {
        const { rows } = await query(
            `INSERT INTO symptoms (visit_id, patient_id, body_system, symptom_name, severity, duration_value, duration_unit, free_text, recorded_by)
       VALUES ($1, $2, $3, $4, $5::severity_level, $6, $7, $8, $9)
       RETURNING id, body_system, symptom_name, severity`,
            [visitId, patientId, s.body_system, s.symptom_name, s.severity, s.duration_value, s.duration_unit, s.free_text, recordedBy]
        );
        results.push(rows[0]);
    }
    return { visit_id: visitId, symptoms: results };
}

export async function getSymptomsByVisit(visitId: string) {
    const { rows } = await query(
        'SELECT id, body_system, symptom_name, severity, duration_value, duration_unit, free_text FROM symptoms WHERE visit_id = $1 ORDER BY created_at',
        [visitId]
    );
    return rows;
}
