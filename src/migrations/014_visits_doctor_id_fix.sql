-- Migration 014: Ensure doctor_id exists in visits
ALTER TABLE visits ADD COLUMN IF NOT EXISTS doctor_id UUID REFERENCES users(id);
