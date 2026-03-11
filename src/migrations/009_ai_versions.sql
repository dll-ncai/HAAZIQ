-- Migration 009: AI Model Versions

CREATE TABLE ai_model_versions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_name    VARCHAR(100) NOT NULL,
    model_name      VARCHAR(200) NOT NULL,
    version         VARCHAR(50)  NOT NULL,
    provider        VARCHAR(100) NOT NULL DEFAULT 'mock',
    is_active       BOOLEAN NOT NULL DEFAULT false,
    accuracy_rate   DECIMAL(5,2),
    total_calls     INT NOT NULL DEFAULT 0,
    avg_latency_ms  INT,
    config          JSONB NOT NULL DEFAULT '{}',
    notes           TEXT,
    activated_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_service_version UNIQUE (service_name, version)
);

CREATE INDEX idx_ai_ver_service ON ai_model_versions(service_name);
CREATE INDEX idx_ai_ver_active  ON ai_model_versions(is_active) WHERE is_active = true;

-- Add receiving_doctor_id and receiving_notes to referrals for the receiving workflow
ALTER TABLE referrals ADD COLUMN IF NOT EXISTS receiving_doctor_id UUID REFERENCES users(id);
ALTER TABLE referrals ADD COLUMN IF NOT EXISTS receiving_notes TEXT;
