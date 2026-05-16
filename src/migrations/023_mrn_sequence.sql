-- Migration 023: MRN Sequence
-- This sequence will manage MRN suffixes to ensure uniqueness and order.

CREATE SEQUENCE IF NOT EXISTS mrn_seq START WITH 100;

-- Sync sequence with existing data if any MRNs exist in the MRN-ISB-XXXXXX format
DO $$
DECLARE
    max_suffix INTEGER;
BEGIN
    SELECT MAX(CAST(substring(mrn from 9) AS INTEGER)) INTO max_suffix 
    FROM patients 
    WHERE mrn LIKE 'MRN-ISB-%';
    
    IF max_suffix IS NOT NULL THEN
        PERFORM setval('mrn_seq', GREATEST(max_suffix, 100));
    END IF;
END $$;
