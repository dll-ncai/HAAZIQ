-- Migration 010: Make doctor_id optional for appointments
ALTER TABLE appointments ALTER COLUMN doctor_id DROP NOT NULL;
