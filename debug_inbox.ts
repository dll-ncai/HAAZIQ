import { query, pool } from './src/db/pool.js';

async function debugInbox() {
    try {
        console.log('🔍 Debugging Specialist Inbox...');

        // 1. Get all specialist users and their linkings
        const { rows: users } = await query(`
            SELECT u.username, u.role_id, sp.facility_id, sp.department_id, rd.name as dept_name, rd.code as dept_code
            FROM users u
            JOIN roles r ON r.id = u.role_id
            LEFT JOIN staff_profiles sp ON sp.user_id = u.id
            LEFT JOIN referral_departments rd ON rd.id = sp.department_id
            WHERE r.name = 'specialist'
        `);
        console.log('--- Specialist Users ---');
        console.table(users);

        // 2. Check clinical_dispositions
        const { rows: dispositions } = await query(`
            SELECT cd.visit_id, cd.gp_final_decision, cd.gp_final_specialty, cd.specialist_feedback_status
            FROM clinical_dispositions cd
            WHERE cd.gp_final_decision IS NOT NULL
        `);
        console.log('--- Finalized Dispositions ---');
        console.table(dispositions);

        // 3. Test the getInbox logic for each specialist
        for (const user of users) {
             const where = ['cd.gp_final_decision IS NOT NULL'];
             const params = [];
             let idx = 1;

             if (user.department_id) {
                 where.push(`(
                    r.target_facility_department_id IN (SELECT id FROM facility_departments WHERE department_id = $${idx})
                    OR
                    cd.gp_final_specialty = (SELECT code FROM referral_departments WHERE id = $${idx})
                    OR
                    cd.gp_final_specialty IS NULL
                )`);
                params.push(user.department_id); idx++;
             }

             const sql = `
                SELECT v.id as visit_id, cd.gp_final_decision, p.first_name || ' ' || p.last_name as patient_name
                FROM clinical_dispositions cd
                JOIN visits v ON v.id = cd.visit_id
                JOIN patients p ON p.id = v.patient_id
                LEFT JOIN referrals r ON r.visit_id = v.id
                WHERE ${where.join(' AND ')}
             `;
             const { rows: results } = await query(sql, params);

             console.log(`\n--- Test Inbox for ${user.username} (Dept: ${user.dept_name || 'NONE'}) ---`);
             console.log(`Found ${results.length} results.`);
             if (results.length > 0) console.table(results);
        }

    } catch (err) {
        console.error('💥 Debug failed:', err);
    } finally {
        await pool.end();
    }
}

debugInbox();
