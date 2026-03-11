import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool, query } from './pool.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function migrate() {
    console.log('🔄 Running migrations...');

    // Create migrations tracking table
    await query(`
    CREATE TABLE IF NOT EXISTS _migrations (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL UNIQUE,
      executed_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

    const migrationsDir = path.join(__dirname, '..', 'migrations');
    const files = fs.readdirSync(migrationsDir)
        .filter(f => f.endsWith('.sql'))
        .sort();

    const { rows: executed } = await query<{ name: string }>(
        'SELECT name FROM _migrations ORDER BY name'
    );
    const executedSet = new Set(executed.map(r => r.name));

    for (const file of files) {
        if (executedSet.has(file)) {
            console.log(`  ✓ ${file} (already applied)`);
            continue;
        }

        const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
        try {
            await query('BEGIN');
            await query(sql);
            await query('INSERT INTO _migrations (name) VALUES ($1)', [file]);
            await query('COMMIT');
            console.log(`  ✅ ${file} applied`);
        } catch (err) {
            await query('ROLLBACK');
            console.error(`  ❌ ${file} failed:`, err);
            throw err;
        }
    }

    console.log('✅ Migrations complete');
    await pool.end();
}

migrate().catch(err => {
    console.error('Migration failed:', err);
    process.exit(1);
});
