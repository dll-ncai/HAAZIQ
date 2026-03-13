import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/auth.js';
import { query } from '../../db/pool.js';
import { validateBody } from '../../utils/validate.js';
import { searchMedicineSchema, favoriteMedicineSchema } from './medicines.schema.js';

export async function medicineRoutes(app: FastifyInstance) {
    // Search medicines
    app.get('/medicines/search', { preHandler: [authenticate] }, async (request, reply) => {
        const { q } = request.query as any;
        if (!q || q.length < 2) return reply.send([]);

        const searchTerm = `%${q}%`;
        const { rows } = await query(
            `SELECT id, name, formula, generic_name, dosage_form, default_strength 
             FROM medicine_catalog 
             WHERE (name ILIKE $1 OR formula ILIKE $1 OR generic_name ILIKE $1)
             AND is_active = true
             ORDER BY name ASC LIMIT 20`,
            [searchTerm]
        );
        return reply.send(rows);
    });

    // List favorites
    app.get('/medicines/favorites', { preHandler: [authenticate] }, async (request, reply) => {
        const { rows } = await query(
            `SELECT m.id, m.name, m.formula, m.generic_name, m.dosage_form, m.default_strength
             FROM medicine_catalog m
             JOIN favorite_medicines f ON f.medicine_id = m.id
             WHERE f.doctor_id = $1
             ORDER BY f.usage_count DESC, m.name ASC`,
            [request.currentUser!.sub]
        );
        return reply.send(rows);
    });

    // Toggle favorite
    app.post('/medicines/favorites/toggle', { preHandler: [authenticate] }, async (request, reply) => {
        const { medicine_id } = request.body as any;

        const { rows: existing } = await query(
            'SELECT id FROM favorite_medicines WHERE doctor_id = $1 AND medicine_id = $2',
            [request.currentUser!.sub, medicine_id]
        );

        if (existing.length > 0) {
            await query('DELETE FROM favorite_medicines WHERE id = $1', [existing[0].id]);
            return reply.send({ favorited: false });
        } else {
            await query(
                'INSERT INTO favorite_medicines (doctor_id, medicine_id) VALUES ($1, $2)',
                [request.currentUser!.sub, medicine_id]
            );
            return reply.send({ favorited: true });
        }
    });
}
