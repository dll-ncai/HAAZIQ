-- Create trigger function if it doesn't exist
CREATE OR REPLACE FUNCTION trigger_set_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create observation retention type enum
CREATE TYPE observation_retention_type AS ENUM ('none', 'observation', 'treatment');
CREATE TYPE observation_outcome_type AS ENUM ('discharged', 'continue_observation', 'escalate_treatment', 'referred');

-- Table for tracking patient retention status
CREATE TABLE observation_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id UUID NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
    patient_id UUID NOT NULL REFERENCES patients(id),
    doctor_id UUID NOT NULL REFERENCES users(id),
    retention_type observation_retention_type NOT NULL DEFAULT 'none',
    reason_for_retention TEXT,
    estimated_duration_minutes INTEGER,
    reassessment_at TIMESTAMPTZ,
    outcome observation_outcome_type,
    outcome_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(visit_id)
);

-- Table for recording administered treatments (In-house)
CREATE TABLE administered_treatments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id UUID NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
    observation_id UUID REFERENCES observation_records(id) ON DELETE CASCADE,
    treatment_name VARCHAR(255) NOT NULL,
    dosage VARCHAR(100),
    route VARCHAR(100), -- oral, IV, IM, nebulization, etc.
    administered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    administered_by_name VARCHAR(255), -- Name of staff/nurse
    notes TEXT,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Table for monitoring instructions
CREATE TABLE monitoring_instructions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id UUID NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
    observation_id UUID REFERENCES observation_records(id) ON DELETE CASCADE,
    parameter VARCHAR(100) NOT NULL, -- vitals, neuro, pain, spo2, etc.
    frequency_minutes INTEGER,
    instruction_notes TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Add triggers for updated_at
CREATE TRIGGER set_timestamp_observation_records
BEFORE UPDATE ON observation_records
FOR EACH ROW EXECUTE PROCEDURE trigger_set_timestamp();

CREATE TRIGGER set_timestamp_monitoring_instructions
BEFORE UPDATE ON monitoring_instructions
FOR EACH ROW EXECUTE PROCEDURE trigger_set_timestamp();
