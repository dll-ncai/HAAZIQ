import bcrypt from 'bcryptjs';
import { query, transaction } from '../../db/pool.js';
import { AppError } from '../../utils/errors.js';
import type { CreateUserInput, UpdateUserInput } from './auth.schema.js';

interface UserRow {
    id: string; username: string; email: string; password_hash: string;
    role_name: string; status: string; permissions: string[];
    facility_id: string | null; department_id: string | null;
    full_name: string;
}

export async function authenticateUser(username: string, password: string) {
    const { rows } = await query<UserRow>(
        `SELECT u.id, u.username, u.email, u.password_hash, r.name as role_name,
            u.status, r.permissions, sp.facility_id, sp.department_id, sp.full_name
     FROM users u
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN staff_profiles sp ON sp.user_id = u.id
     WHERE u.username = $1`,
        [username]
    );

    if (rows.length === 0) throw AppError.unauthorized('Invalid credentials');
    const user = rows[0];

    if (user.status !== 'active') throw AppError.forbidden('Account suspended');

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) throw AppError.unauthorized('Invalid credentials');

    // Update last login
    await query('UPDATE users SET last_login_at = now() WHERE id = $1', [user.id]);

    return {
        sub: user.id,
        username: user.username,
        role: user.role_name,
        facilityId: user.facility_id,
        departmentId: user.department_id,
        permissions: user.permissions || [],
        fullName: user.full_name,
    };
}

export async function createUser(input: CreateUserInput) {
    // Check unique constraints
    const { rows: existing } = await query(
        'SELECT id FROM users WHERE username = $1 OR email = $2',
        [input.username, input.email]
    );
    if (existing.length > 0) throw AppError.conflict('Username or email already exists');

    const passwordHash = await bcrypt.hash(input.password, 12);
    const { rows: roleRows } = await query<{ id: string }>(
        'SELECT id FROM roles WHERE name = $1::user_role',
        [input.role]
    );
    if (roleRows.length === 0) throw AppError.badRequest('Invalid role');

    return transaction(async (client) => {
        const { rows: userRows } = await client.query<{ id: string; created_at: string }>(
            `INSERT INTO users (username, email, password_hash, role_id, status)
       VALUES ($1, $2, $3, $4, 'active')
       RETURNING id, created_at`,
            [input.username, input.email, passwordHash, roleRows[0].id]
        );
        const userId = userRows[0].id;

        await client.query(
            `INSERT INTO staff_profiles (user_id, full_name, cnic, phone, designation, specialization, facility_id, department_id, license_number)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
            [userId, input.full_name, input.cnic, input.phone, input.designation, input.specialization, input.facility_id, input.department_id, input.license_number]
        );

        return { id: userId, username: input.username, role: input.role, status: 'active', created_at: userRows[0].created_at };
    });
}

export async function listUsers(page: number, limit: number) {
    const offset = (page - 1) * limit;
    const { rows: countRows } = await query<{ count: string }>('SELECT COUNT(*) as count FROM users');
    const total = parseInt(countRows[0].count, 10);

    const { rows } = await query(
        `SELECT u.id, u.username, u.email, r.name as role, u.status, u.last_login_at,
            sp.full_name, sp.facility_id
     FROM users u
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN staff_profiles sp ON sp.user_id = u.id
     ORDER BY u.created_at DESC
     LIMIT $1 OFFSET $2`,
        [limit, offset]
    );

    return { data: rows, total };
}

export async function listDoctors() {
    const { rows } = await query(
        `SELECT u.id, sp.full_name, sp.specialization, sp.facility_id, r.name as role
     FROM users u
     JOIN roles r ON r.id = u.role_id
     JOIN staff_profiles sp ON sp.user_id = u.id
     WHERE r.name IN ('bhu_doctor', 'specialist') AND u.status = 'active'
     ORDER BY sp.full_name`
    );
    return rows;
}

export async function updateUser(id: string, input: UpdateUserInput) {
    const sets: string[] = [];
    const params: any[] = [];
    let idx = 1;

    if (input.status) { sets.push(`status = $${idx}::user_status`); params.push(input.status); idx++; }
    if (input.email) { sets.push(`email = $${idx}`); params.push(input.email); idx++; }
    if (input.role) {
        const { rows: roleRows } = await query<{ id: string }>('SELECT id FROM roles WHERE name = $1::user_role', [input.role]);
        if (roleRows.length > 0) { sets.push(`role_id = $${idx}`); params.push(roleRows[0].id); idx++; }
    }

    if (sets.length === 0) throw AppError.badRequest('Nothing to update');

    sets.push(`updated_at = now()`);
    params.push(id);
    await query(`UPDATE users SET ${sets.join(', ')} WHERE id = $${idx}`, params);

    if (input.full_name) {
        await query('UPDATE staff_profiles SET full_name = $1, updated_at = now() WHERE user_id = $2', [input.full_name, id]);
    }

    return { id, updated_at: new Date().toISOString() };
}
