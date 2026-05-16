import bcrypt from 'bcryptjs';
import { pool, query } from './pool.js';

const PERMISSIONS = {
    receptionist: [
        'patient:create', 'patient:read', 'patient:update',
        'appointment:create', 'appointment:read', 'appointment:update', 'appointment:delete',
        'symptom:create', 'symptom:read',
        'vital:create', 'vital:read',
        'triage:read',
        'visit:create', 'visit:read',
    ],
    bhu_doctor: [
        'patient:read', 'patient:update',
        'appointment:read',
        'symptom:create', 'symptom:read',
        'vital:create', 'vital:read',
        'triage:create', 'triage:read', 'triage:override',
        'visit:create', 'visit:read', 'visit:update',
        'note:create', 'note:read', 'note:update',
        'prescription:create', 'prescription:read', 'prescription:finalize',
        'referral:create', 'referral:read', 'referral:update',
        'ai:read', 'ai:action',
    ],
    specialist: [
        'patient:read',
        'referral:read', 'referral:acknowledge', 'referral:feedback', 'referral:close',
    ],
    admin: [
        'patient:create', 'patient:read', 'patient:update',
        'appointment:create', 'appointment:read', 'appointment:update', 'appointment:delete',
        'symptom:read', 'vital:read', 'triage:read',
        'visit:read',
        'note:read',
        'prescription:read',
        'referral:read', 'referral:analytics',
        'ai:read', 'ai:analytics',
        'audit:read', 'audit:export',
        'user:create', 'user:read', 'user:update',
        'facility:create', 'facility:read', 'facility:update',
        'department:create', 'department:read', 'department:update',
    ],
};

async function seed() {
    console.log('🌱 Seeding database...');

    // ── 1. Roles ──
    for (const [roleName, perms] of Object.entries(PERMISSIONS)) {
        await query(
            `INSERT INTO roles (name, description, permissions)
       VALUES ($1::user_role, $2, $3)
       ON CONFLICT (name) DO UPDATE SET permissions = $3, updated_at = now()`,
            [roleName, `${roleName} role`, JSON.stringify(perms)]
        );
    }
    console.log('  ✅ Roles seeded');

    // ── 2. BHU Facility ──
    await query(
        `INSERT INTO facilities (name, code, type, city, address)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (code) DO NOTHING`,
        ['BHU Sector G-9', 'BHU-ISB-G9', 'BHU', 'Islamabad', 'Sector G-9, Islamabad']
    );
    console.log('  ✅ BHU facility seeded');

    // ── 3. Referral Facilities ──
    const facilities = [
        ['Pakistan Institute of Medical Sciences', 'PIMS-ISB', 'tertiary', 'public', 'Islamabad'],
        ['Polyclinic Hospital', 'POLY-ISB', 'secondary', 'public', 'Islamabad'],
        ['Federal Government Services Hospital', 'FGSH-ISB', 'secondary', 'public', 'Islamabad'],
        ['Shifa International Hospital', 'SHIFA-ISB', 'tertiary', 'private', 'Islamabad'],
        ['PAEC General Hospital', 'PAEC-ISB', 'secondary', 'public', 'Islamabad'],
        ['National Institute of Health', 'NIH-ISB', 'specialized', 'public', 'Islamabad'],
        ['Holy Family Hospital', 'HFH-RWP', 'tertiary', 'public', 'Rawalpindi'],
        ['Benazir Bhutto Hospital', 'BBH-RWP', 'tertiary', 'public', 'Rawalpindi'],
        ['Combined Military Hospital', 'CMH-RWP', 'tertiary', 'military', 'Rawalpindi'],
        ['Armed Forces Institute of Cardiology', 'AFIC-RWP', 'specialized', 'military', 'Rawalpindi'],
        ['Capital Hospital', 'CAP-ISB', 'secondary', 'public', 'Islamabad'],
    ];
    for (const [name, code, type, sector, city] of facilities) {
        await query(
            `INSERT INTO referral_facilities (name, code, type, sector, city)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (code) DO NOTHING`,
            [name, code, type, sector, city]
        );
    }
    console.log('  ✅ Referral facilities seeded');

    // ── 4. Referral Departments ──
    const departments = [
        ['Emergency', 'EMER', 'acute_care', true],
        ['Internal Medicine', 'IMED', 'medicine', false],
        ['Cardiology', 'CARD', 'medicine', true],
        ['Neurology', 'NEUR', 'medicine', true],
        ['Pulmonology', 'PULM', 'medicine', false],
        ['Psychiatry', 'PSYC', 'medicine', false],
        ['Dermatology', 'DERM', 'medicine', false],
        ['General Surgery', 'GSUR', 'surgery', true],
        ['Orthopedics', 'ORTH', 'surgery', true],
        ['Urology', 'UROL', 'surgery', false],
        ['ENT', 'ENT', 'surgery', false],
        ['Ophthalmology', 'OPHT', 'surgery', true],
        ['Gynecology & Obstetrics', 'GYOB', 'maternal', true],
        ['Pediatrics', 'PEDS', 'pediatric', true],
    ];
    for (const [name, code, category, emergCap] of departments) {
        await query(
            `INSERT INTO referral_departments (name, code, category, is_emergency_capable)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (code) DO NOTHING`,
            [name, code, category, emergCap]
        );
    }
    console.log('  ✅ Referral departments seeded');

    // ── 5. Facility-Department Mappings (PIMS — all departments) ──
    await query(
        `INSERT INTO facility_departments (facility_id, department_id, accepts_referrals, accepts_emergency, priority_score)
     SELECT rf.id, rd.id, true, rd.is_emergency_capable, 80
     FROM referral_facilities rf CROSS JOIN referral_departments rd
     WHERE rf.code = 'PIMS-ISB'
     ON CONFLICT ON CONSTRAINT uq_facility_department DO NOTHING`
    );

    // Polyclinic — exclude NEUR, UROL
    await query(
        `INSERT INTO facility_departments (facility_id, department_id, accepts_referrals, accepts_emergency, priority_score)
     SELECT rf.id, rd.id, true, rd.is_emergency_capable, 60
     FROM referral_facilities rf CROSS JOIN referral_departments rd
     WHERE rf.code = 'POLY-ISB' AND rd.code NOT IN ('NEUR', 'UROL')
     ON CONFLICT ON CONSTRAINT uq_facility_department DO NOTHING`
    );

    // Shifa — all departments
    await query(
        `INSERT INTO facility_departments (facility_id, department_id, accepts_referrals, accepts_emergency, priority_score)
     SELECT rf.id, rd.id, true, rd.is_emergency_capable, 70
     FROM referral_facilities rf CROSS JOIN referral_departments rd
     WHERE rf.code = 'SHIFA-ISB'
     ON CONFLICT ON CONSTRAINT uq_facility_department DO NOTHING`
    );

    // AFIC — only EMER, CARD, GSUR
    await query(
        `INSERT INTO facility_departments (facility_id, department_id, accepts_referrals, accepts_emergency, priority_score)
     SELECT rf.id, rd.id, true, rd.is_emergency_capable, 90
     FROM referral_facilities rf CROSS JOIN referral_departments rd
     WHERE rf.code = 'AFIC-RWP' AND rd.code IN ('EMER', 'CARD', 'GSUR')
     ON CONFLICT ON CONSTRAINT uq_facility_department DO NOTHING`
    );
    console.log('  ✅ Facility-department mappings seeded');

    // ── 6. Admin User ──
    const adminPasswordHash = await bcrypt.hash('admin123', 12);
    const { rows: adminRoleRows } = await query<{ id: string }>(
        `SELECT id FROM roles WHERE name = 'admin'`
    );

    if (adminRoleRows.length > 0) {
        const adminRoleId = adminRoleRows[0].id;
        await query(
            `INSERT INTO users (username, email, password_hash, role_id, status)
       VALUES ($1, $2, $3, $4, 'active')
       ON CONFLICT (username) DO NOTHING`,
            ['admin', 'admin@haaziq.health', adminPasswordHash, adminRoleId]
        );

        // Staff profile for admin
        const { rows: adminUser } = await query<{ id: string }>(
            `SELECT id FROM users WHERE username = 'admin'`
        );
        if (adminUser.length > 0) {
            await query(
                `INSERT INTO staff_profiles (user_id, full_name, designation, cnic)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id) DO NOTHING`,
                [adminUser[0].id, 'System Administrator', 'Admin', '00000-0000000-0']
            );
        }
    }
    console.log('  ✅ Admin user seeded (admin / admin123)');

    // ── 7. Demo BHU Doctor ──
    const drPasswordHash = await bcrypt.hash('doctor123', 12);
    const { rows: drRoleRows } = await query<{ id: string }>(
        `SELECT id FROM roles WHERE name = 'bhu_doctor'`
    );
    const { rows: bhuFacility } = await query<{ id: string }>(
        `SELECT id FROM facilities WHERE code = 'BHU-ISB-G9'`
    );

    if (drRoleRows.length > 0 && bhuFacility.length > 0) {
        await query(
            `INSERT INTO users (username, email, password_hash, role_id, status)
       VALUES ($1, $2, $3, $4, 'active')
       ON CONFLICT (username) DO NOTHING`,
            ['dr.farhan', 'farhan@bhu.gov.pk', drPasswordHash, drRoleRows[0].id]
        );

        const { rows: drUser } = await query<{ id: string }>(
            `SELECT id FROM users WHERE username = 'dr.farhan'`
        );
        if (drUser.length > 0) {
            await query(
                `INSERT INTO staff_profiles (user_id, full_name, designation, facility_id, license_number)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (user_id) DO NOTHING`,
                [drUser[0].id, 'Dr. Farhan Ahmed', 'Medical Officer', bhuFacility[0].id, 'PMDC-12345']
            );
        }
    }
    console.log('  ✅ Demo doctor seeded (dr.farhan / doctor123)');

    // ── 8. Demo Receptionist ──
    const recPasswordHash = await bcrypt.hash('reception123', 12);
    const { rows: recRoleRows } = await query<{ id: string }>(
        `SELECT id FROM roles WHERE name = 'receptionist'`
    );

    if (recRoleRows.length > 0 && bhuFacility.length > 0) {
        await query(
            `INSERT INTO users (username, email, password_hash, role_id, status)
       VALUES ($1, $2, $3, $4, 'active')
       ON CONFLICT (username) DO NOTHING`,
            ['nadia.khan', 'nadia@bhu.gov.pk', recPasswordHash, recRoleRows[0].id]
        );

        const { rows: recUser } = await query<{ id: string }>(
            `SELECT id FROM users WHERE username = 'nadia.khan'`
        );
        if (recUser.length > 0) {
            await query(
                `INSERT INTO staff_profiles (user_id, full_name, designation, facility_id)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id) DO NOTHING`,
                [recUser[0].id, 'Nadia Khan', 'Receptionist', bhuFacility[0].id]
            );
        }
    }
    console.log('  ✅ Demo receptionist seeded (nadia.khan / reception123)');

    // ── 9. Demo PIMS Specialist ──
    const specPasswordHash = await bcrypt.hash('specialist123', 12);
    const { rows: specRoleRows } = await query<{ id: string }>(
        `SELECT id FROM roles WHERE name = 'specialist'`
    );

    if (specRoleRows.length > 0) {
        await query(
            `INSERT INTO users (username, email, password_hash, role_id, status)
       VALUES ($1, $2, $3, $4, 'active')
       ON CONFLICT (username) DO UPDATE SET
         password_hash = EXCLUDED.password_hash,
         role_id = EXCLUDED.role_id,
         status = 'active'`,
            ['pims.specialist', 'specialist@pims.gov.pk', specPasswordHash, specRoleRows[0].id]
        );

        const { rows: specUser } = await query<{ id: string }>(
            `SELECT id FROM users WHERE username = 'pims.specialist'`
        );
        if (specUser.length > 0) {
            await query(
                `INSERT INTO staff_profiles (user_id, full_name, designation)
         VALUES ($1, $2, $3)
         ON CONFLICT (user_id) DO UPDATE SET
           full_name = EXCLUDED.full_name,
           designation = EXCLUDED.designation`,
                [specUser[0].id, 'Dr. Specialist PIMS', 'Consultant Cardiologist']
            );
        }
    }
    console.log('  ✅ Demo specialist seeded (pims.specialist / specialist123)');

    console.log('✅ Seeding complete');
    await pool.end();
}

seed().catch(err => {
    console.error('Seed failed:', err);
    process.exit(1);
});
