import { pool, query } from './pool.js';
import { v4 as uuidv4 } from 'uuid';

async function seedDemoData() {
    console.log('🌱 Seeding clinical demo data (15 Realistic Patients & Referrals)...');

    // 1. Get necessary infrastructure IDs
    const { rows: facilities } = await query('SELECT id, name, code FROM facilities WHERE code = $1', ['BHU-ISB-G9']);
    const { rows: drUsers } = await query('SELECT id, username FROM users WHERE username = $1', ['dr.farhan']);
    const { rows: aficUsers } = await query('SELECT id FROM users WHERE username = $1', ['afic.specialist']);
    const { rows: pimsUsers } = await query('SELECT id FROM users WHERE username = $1', ['pims.specialist']);
    const { rows: refFacilities } = await query('SELECT id, name, code FROM referral_facilities');
    const { rows: refDepts } = await query('SELECT id, name, code FROM referral_departments');

    if (facilities.length === 0 || drUsers.length === 0) {
        console.error('❌ Required infrastructure data missing. Run original seed first.');
        return;
    }

    const bhuId = facilities[0].id;
    const bhuName = facilities[0].name;
    const bhuCode = facilities[0].code;
    const doctorId = drUsers[0].id;
    const doctorName = 'Dr. Farhan Ahmed';
    const aficSpecId = aficUsers[0]?.id;
    const pimsSpecId = pimsUsers[0]?.id;

    const getFacDeptId = async (facName: string, deptCode: string) => {
        const facId = refFacilities.find(f => f.name.includes(facName))?.id;
        const deptId = refDepts.find(d => d.code === deptCode)?.id;
        if (!facId || !deptId) return null;
        const { rows } = await query(
            'SELECT id FROM facility_departments WHERE facility_id = $1 AND department_id = $2',
            [facId, deptId]
        );
        return rows[0]?.id;
    };

    const patientData = [
        { first: 'Ahmed', last: 'Ali', dob: '1975-04-12', gender: 'male' as const, phone: '0300-5551111', mrn: 'MRN-001' },
        { first: 'Zubair', last: 'Hassan', dob: '1982-08-22', gender: 'male' as const, phone: '0312-4442222', mrn: 'MRN-002' },
        { first: 'Saira', last: 'Banu', dob: '1990-11-05', gender: 'female' as const, phone: '0333-3334444', mrn: 'MRN-003' },
        { first: 'Kamran', last: 'Khan', dob: '1970-01-15', gender: 'male' as const, phone: '0345-2228888', mrn: 'MRN-004' },
        { first: 'Mariam', last: 'Saeed', dob: '1988-03-30', gender: 'female' as const, phone: '0321-1115555', mrn: 'MRN-005' },
        { first: 'Usman', last: 'Ghani', dob: '1995-06-18', gender: 'male' as const, phone: '0301-9997777', mrn: 'MRN-006' },
        { first: 'Ayesha', last: 'Siddiqui', dob: '1980-09-12', gender: 'female' as const, phone: '0305-8884444', mrn: 'MRN-007' },
        { first: 'Faisal', last: 'Javed', dob: '1965-02-28', gender: 'male' as const, phone: '0315-7771111', mrn: 'MRN-008' },
        { first: 'Nida', last: 'Fatima', dob: '1992-07-04', gender: 'female' as const, phone: '0322-6663333', mrn: 'MRN-009' },
        { first: 'Omar', last: 'Sharif', dob: '1985-12-25', gender: 'male' as const, phone: '0344-4440000', mrn: 'MRN-010' },
        { first: 'Bilal', last: 'Akram', dob: '1977-10-10', gender: 'male' as const, phone: '0300-1110000', mrn: 'MRN-011' },
        { first: 'Sadia', last: 'Rehman', dob: '1998-05-20', gender: 'female' as const, phone: '0310-2229999', mrn: 'MRN-012' },
        { first: 'Rizwan', last: 'Ahmed', dob: '1968-11-14', gender: 'male' as const, phone: '0331-5550000', mrn: 'MRN-013' },
        { first: 'Hafsa', last: 'Noor', dob: '2000-01-01', gender: 'female' as const, phone: '0341-9991111', mrn: 'MRN-014' },
        { first: 'Tariq', last: 'Mehmood', dob: '1958-06-06', gender: 'male' as const, phone: '0320-7778888', mrn: 'MRN-015' },
    ];

    for (const p of patientData) {
        const { rows: patientRows } = await query(
            `INSERT INTO patients (id, mrn, first_name, last_name, date_of_birth, gender, phone, facility_id)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             ON CONFLICT (mrn) DO UPDATE SET updated_at = now()
             RETURNING id`,
            [uuidv4(), p.mrn, p.first, p.last, p.dob, p.gender, p.phone, bhuId]
        );
        
        const patientId = patientRows[0].id;
        const willRefer = Math.random() > 0.3;
        const visitStatus = willRefer ? 'referred' : 'managed_at_bhu';
        const visitId = uuidv4();

        await query(
            `INSERT INTO visits (id, patient_id, facility_id, doctor_id, status)
             VALUES ($1, $2, $3, $4, $5)`,
            [visitId, patientId, bhuId, doctorId, visitStatus]
        );

        await query(
            `INSERT INTO vitals (visit_id, patient_id, systolic_bp, diastolic_bp, heart_rate, respiratory_rate, temperature_celsius, spo2_percent)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [visitId, patientId, 110 + Math.floor(Math.random() * 50), 70 + Math.floor(Math.random() * 30), 70 + Math.floor(Math.random() * 30), 18, 36.5 + (Math.random() * 1.5), 95 + Math.floor(Math.random() * 5)]
        );

        if (willRefer) {
            const isCardio = Math.random() > 0.5;
            const facDeptId = await getFacDeptId(isCardio ? 'Armed Forces' : 'Pakistan Institute', isCardio ? 'CARD' : 'EMER');
            
            if (facDeptId) {
                const referralId = uuidv4();
                // Actual DB ENUM: 'created', 'sent', 'received', 'reviewed', 'closed'
                const rStatus = Math.random() > 0.4 ? 'reviewed' : 'sent';
                const urgency = Math.random() > 0.5 ? 'emergency' : 'urgent';
                
                await query(
                    `INSERT INTO referrals (id, patient_id, visit_id, referring_doctor_id, referring_facility_id, target_facility_department_id, urgency, status, reason)
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
                    [referralId, patientId, visitId, doctorId, bhuId, facDeptId, urgency, rStatus, `Referred for ${isCardio ? 'Cardiac' : 'Emergency'} evaluation.`]
                );

                await query(
                    `INSERT INTO referral_handoff_summaries (
                        referral_id, patient_name, patient_age, patient_gender, chief_complaint, 
                        symptoms_snapshot, vitals_snapshot, triage_priority, referral_reason, 
                        referral_urgency, referring_doctor_name, referring_facility_name, referring_facility_code, diagnosis
                    )
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) 
                     ON CONFLICT (referral_id) DO NOTHING`,
                    [
                        referralId, `${p.first} ${p.last}`, 40, p.gender, 'Chest pain and discomfort', 
                        JSON.stringify({ symptoms: ['pain', 'nausea'] }), JSON.stringify({ bp: "120/80" }), 
                        'P1_emergency', 'Clinical instability', urgency, doctorName, bhuName, bhuCode,
                        isCardio ? 'Suspected Myocardial Infarction' : 'Acute Respiratory Distress'
                    ]
                );

                if (rStatus === 'reviewed') {
                    // Match referral_quality ENUM: 'accurate', 'delayed', 'unnecessary', 'insufficient_information'
                    const quality = ['accurate', 'delayed', 'unnecessary', 'insufficient_information'][Math.floor(Math.random() * 4)];
                    await query(
                        `INSERT INTO referral_feedback (referral_id, rated_by, quality_rating, clinical_feedback, improvement_suggestions)
                         VALUES ($1, $2, $3, $4, $5) ON CONFLICT (referral_id) DO NOTHING`,
                        [
                            referralId, 
                            isCardio ? aficSpecId : pimsSpecId, 
                            quality, 
                            'Provided clinical context was helpful.',
                            'Maintain current triage protocols.'
                        ]
                    );
                }
            }
        }
    }

    console.log('✅ Demo data seeding complete');
    await pool.end();
}

seedDemoData().catch(err => { console.error('Seed failed:', err); process.exit(1); });
