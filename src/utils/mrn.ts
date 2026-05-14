import { query } from '../db/pool.js';

/**
 * Generate a facility-prefixed MRN.
 * Format: MRN-ISB-XXXXXX (zero-padded sequence)
 */
export async function generateMRN(facilityCode = 'ISB'): Promise<string> {
    const result = await query<{ nextval: string }>(
        "SELECT nextval('mrn_seq')"
    );
    const seq = result.rows[0].nextval;
    return `MRN-${facilityCode}-${String(seq).padStart(6, '0')}`;
}
