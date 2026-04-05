import bcrypt from 'bcryptjs';
import { query, pool } from './src/db/pool.js';

async function fixSpecialist() {
    try {
        console.log('🔍 Checking specialist user...');
        
        // 1. Get specialist role
        const { rows: roles } = await query("SELECT id FROM roles WHERE name = 'specialist'");
        if (roles.length === 0) {
            console.error("❌ Specialist role not found. Please run seed first.");
            process.exit(1);
        }
        const roleId = roles[0].id;
        console.log(`✅ Specialist Role ID: ${roleId}`);

        // 2. Get PIMS facility
        const { rows: refFacilities } = await query("SELECT id FROM referral_facilities WHERE code = 'PIMS-ISB'");
        if (refFacilities.length === 0) {
            console.error("❌ PIMS facility (referral_facilities) not found.");
            process.exit(1);
        }
        const facilityId = refFacilities[0].id;
        console.log(`✅ PIMS Facility ID (referral_facilities): ${facilityId}`);

        // 3. Upsert user
        const passwordHash = await bcrypt.hash('specialist123', 12);
        const { rows: existing } = await query("SELECT id FROM users WHERE username = 'pims.specialist'");
        
        let userId;
        if (existing.length === 0) {
            const { rows: newUser } = await query(
                "INSERT INTO users (username, email, password_hash, role_id, status) VALUES ($1, $2, $3, $4, 'active') RETURNING id",
                ['pims.specialist', 'specialist@pims.gov.pk', passwordHash, roleId]
            );
            userId = newUser[0].id;
            console.log("🚀 Created new user: pims.specialist");
        } else {
            userId = existing[0].id;
            await query(
                "UPDATE users SET password_hash = $1, role_id = $2 WHERE id = $3",
                [passwordHash, roleId, userId]
            );
            console.log("🔄 Updated existing user password and role: pims.specialist");
        }

        // 4. Upsert Staff Profile
        // Note: staff_profiles.facility_id might have a FK constraint to 'facilities' table.
        // Let's check if PIMS exists in the 'facilities' table as well.
        const { rows: pimsFac } = await query("SELECT id FROM facilities WHERE code = 'PIMS-ISB'");
        let staffFacilityId = pimsFac.length > 0 ? pimsFac[0].id : null;

        await query(
            `INSERT INTO staff_profiles (user_id, full_name, designation, facility_id) 
             VALUES ($1, $2, $3, $4) 
             ON CONFLICT (user_id) DO UPDATE SET designation = $3`,
            [userId, 'Dr. Specialist PIMS', 'Consultant Cardiologist', staffFacilityId]
        );
        console.log("✅ Staff profile synchronized.");

        console.log("\n✨ SUCCESS! Try logging in now with:");
        console.log("Username: pims.specialist");
        console.log("Password: specialist123");

    } catch (err) {
        console.error("💥 Error fixing specialist:", err);
    } finally {
        await pool.end();
    }
}

fixSpecialist();
