import { query } from '../db/pool.js';

/**
 * Generate a facility-prefixed MRN.
 * Format: MRN-ISB-XXXXXX (zero-padded sequence)
 */
export async function generateMRN(facilityCode = 'ISB'): Promise<string> {
    const result = await query<{ count: string }>(
        'SELECT COUNT(*) as count FROM patients'
    );
    const seq = parseInt(result.rows[0].count, 10) + 1;
    return `MRN-${facilityCode}-${String(seq).padStart(6, '0')}`;
}
