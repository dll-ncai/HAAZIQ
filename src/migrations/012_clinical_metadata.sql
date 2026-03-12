-- Migration 012: Clinical Metadata
ALTER TABLE visits ADD COLUMN is_pregnant BOOLEAN DEFAULT false;
ALTER TABLE vitals ADD COLUMN pain_score INT CHECK (pain_score BETWEEN 0 AND 10);
