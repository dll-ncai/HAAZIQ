import bcrypt from 'bcryptjs';
import { query, pool } from './src/db/pool.js';

async function createSpecialist() {
    try {
        const passwordHash = await bcrypt.hash('specialist123', 12);

        // 1. Get specialist role
        const { rows: roles } = await query("SELECT id FROM roles WHERE name = 'specialist'");
        if (roles.length === 0) {
            console.error("Specialist role not found. Please run seed first.");
            process.exit(1);
        }
        const roleId = roles[0].id;

        // 2. Get PIMS facility
        const { rows: facilities } = await query("SELECT id FROM facilities WHERE code = 'PIMS-ISB' OR name LIKE '%PIMS%'");
        // Wait, seed.ts adds them to referral_facilities, not facilities. 
        // Oh, staff_profiles.facility_id is a FK to facilities. Let's check table definitions.

        const { rows: refFacilities } = await query("SELECT id FROM referral_facilities WHERE code = 'PIMS-ISB'");
        if (refFacilities.length === 0) {
            console.error("PIMS facility not found.");
            process.exit(1);
        }
        const facilityId = refFacilities[0].id;

        // 3. Create user
        const { rows: existing } = await query("SELECT id FROM users WHERE username = 'pims.specialist'");
        let userId;
        if (existing.length === 0) {
            const { rows: newUser } = await query(
                "INSERT INTO users (username, email, password_hash, role_id, status) VALUES ($1, $2, $3, $4, 'active') RETURNING id",
                ['pims.specialist', 'specialist@pims.gov.pk', passwordHash, roleId]
            );
            userId = newUser[0].id;
            console.log("User created: pims.specialist");
        } else {
            userId = existing[0].id;
            console.log("User already exists: pims.specialist");
        }

        // 4. Create Staff Profile
        await query(
            "INSERT INTO staff_profiles (user_id, full_name, designation, facility_id) VALUES ($1, $2, $3, $4) ON CONFLICT (user_id) DO UPDATE SET facility_id = $4",
            [userId, 'Dr. Specialist PIMS', 'Consultant Cardiologist', facilityId]
        );
        console.log("Staff profile created/updated for PIMS");

        console.log("\nSuccess! Credentials:");
        console.log("Username: pims.specialist");
        console.log("Password: specialist123");

    } catch (err) {
        console.error("Failed to create specialist:", err);
    } finally {
        await pool.end();
    }
}

createSpecialist();
