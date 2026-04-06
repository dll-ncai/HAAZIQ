-- Migration 022: Increase Field Lengths for Clinical Documentation
-- Converting VARCHAR fields to TEXT to prevent trimming of detailed content.

-- 1. Updates to visits table
ALTER TABLE visits ALTER COLUMN diagnosis TYPE TEXT;
ALTER TABLE visits ALTER COLUMN outcome TYPE TEXT;
ALTER TABLE visits ALTER COLUMN icd10_code TYPE VARCHAR(20);

-- 2. Updates to clinical_dispositions table
ALTER TABLE clinical_dispositions ALTER COLUMN gp_initial_specialty TYPE TEXT;
ALTER TABLE clinical_dispositions ALTER COLUMN ai_specialty TYPE TEXT;
ALTER TABLE clinical_dispositions ALTER COLUMN gp_final_specialty TYPE TEXT;
