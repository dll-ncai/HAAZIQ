import { pool, query } from './pool.js';
import { v4 as uuidv4 } from 'uuid';

async function seedDoctorPortalData() {
    console.log('🌱 Adding active queue records for Doctor Portal...');

    // 1. Get necessary infrastructure IDs
    const { rows: facilities } = await query('SELECT id, name, code FROM facilities WHERE code = $1', ['BHU-ISB-G9']);
    const { rows: drUsers } = await query('SELECT id, username FROM users WHERE username = $1', ['dr.durreqaunain']);
    
    if (facilities.length === 0 || drUsers.length === 0) {
        console.error('❌ Required infrastructure data missing. Run original seed first.');
        return;
    }

    const bhuId = facilities[0].id;
    const doctorId = drUsers[0].id;
    const today = new Date().toLocaleDateString('en-CA');

    const activePatients = [
        { first: 'Musa', last: 'Ibrahim', dob: '2015-05-10', gender: 'male' as const, phone: '0300-1112223', mrn: 'MRN-101', priority: 'P1_emergency', complaint: 'Severe respiratory distress, blue lips' },
        { first: 'Hassan', last: 'Abbas', dob: '1980-12-12', gender: 'male' as const, phone: '0312-3334445', mrn: 'MRN-102', priority: 'P2_urgent', complaint: 'High grade fever (103F) and severe body aches' },
        { first: 'Sara', last: 'Ahmed', dob: '1992-03-15', gender: 'female' as const, phone: '0333-5556667', mrn: 'MRN-103', priority: 'P2_urgent', complaint: 'Sudden onset of sharp abdominal pain' },
        { first: 'Rashid', last: 'Minhas', dob: '1975-07-20', gender: 'male' as const, phone: '0345-7778889', mrn: 'MRN-104', priority: 'P3_semi_urgent', complaint: 'Chronic back pain flare-up' },
        { first: 'Anum', last: 'Malik', dob: '1998-10-05', gender: 'female' as const, phone: '0321-9990001', mrn: 'MRN-105', priority: 'P4_routine', complaint: 'Follow up for skin rash' },
        { first: 'Ishaq', last: 'Dar', dob: '1955-01-01', gender: 'male' as const, phone: '0301-1234567', mrn: 'MRN-106', priority: 'P3_semi_urgent', complaint: 'Hypertension follow up, dizziness' },
        { first: 'Kiran', last: 'Shah', dob: '1985-09-09', gender: 'female' as const, phone: '0305-7654321', mrn: 'MRN-107', priority: 'P4_routine', complaint: 'General fatigue and headache' },
    ];

    for (const [idx, p] of activePatients.entries()) {
        const startHour = 9 + Math.floor(idx / 4);
        const startMin = (idx % 4) * 15;
        const timeSlot = `${startHour.toString().padStart(2, '0')}:${startMin.toString().padStart(2, '0')}:00`;

        // UPSERT patient
        const { rows: patientRows } = await query(
            `INSERT INTO patients (id, mrn, first_name, last_name, date_of_birth, gender, phone, facility_id)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             ON CONFLICT (mrn) DO UPDATE SET updated_at = now()
             RETURNING id`,
            [uuidv4(), p.mrn, p.first, p.last, p.dob, p.gender, p.phone, bhuId]
        );
        
        const patientId = patientRows[0].id;

        // Use standard INSERT and handle conflict by getting the existing ID if it fails
        let apptId: string;
        try {
            const { rows: apptRows } = await query(
                `INSERT INTO appointments (id, patient_id, facility_id, doctor_id, appointment_date, time_slot_start, time_slot_end, status, queue_position, priority)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                 RETURNING id`,
                [uuidv4(), patientId, bhuId, doctorId, today, timeSlot, '18:00:00', 'checked_in', idx + 50, p.priority]
            );
            apptId = apptRows[0].id;
        } catch (err: any) {
            if (err.code === '23505') { // Unique constraint violation
                const { rows: existing } = await query(
                    `SELECT id FROM appointments WHERE doctor_id = $1 AND appointment_date = $2 AND time_slot_start = $3`,
                    [doctorId, today, timeSlot]
                );
                apptId = existing[0].id;
                // Update status to checked_in just in case
                await query(`UPDATE appointments SET status = 'checked_in', priority = $1 WHERE id = $2`, [p.priority, apptId]);
            } else {
                throw err;
            }
        }

        // Create visit for Today
        const { rows: visitRows } = await query(
            `INSERT INTO visits (id, patient_id, facility_id, appointment_id, doctor_id, status, chief_complaint)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING id`,
            [uuidv4(), patientId, bhuId, apptId, doctorId, 'triaged', p.complaint]
        );
        const visitId = visitRows[0].id;

        // Vitals
        await query(
            `INSERT INTO vitals (visit_id, patient_id, systolic_bp, diastolic_bp, heart_rate, respiratory_rate, temperature_celsius, spo2_percent)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [visitId, patientId, 110 + Math.floor(Math.random() * 50), 70 + Math.floor(Math.random() * 30), 70 + Math.floor(Math.random() * 30), 18, 36.5 + (Math.random() * 2), 95 + Math.floor(Math.random() * 5)]
        );

        // Triage Assessment
        await query(
            `INSERT INTO triage_assessments (visit_id, patient_id, computed_priority, final_priority)
             VALUES ($1, $2, $3, $4)`,
            [visitId, patientId, p.priority, p.priority]
        );
    }

    console.log('✅ Doctor Portal active queue data seeded');
    await pool.end();
}

seedDoctorPortalData().catch(err => { console.error('Seed failed:', err); process.exit(1); });
