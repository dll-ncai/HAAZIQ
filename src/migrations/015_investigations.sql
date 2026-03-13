-- Migration 015: Investigations & Laboratory Module
CREATE TYPE investigation_status AS ENUM ('ordered', 'pending', 'result_available', 'reviewed');

CREATE TABLE investigations (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id          UUID          NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
    patient_id        UUID          NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    doctor_id         UUID          NOT NULL REFERENCES users(id),
    test_name         VARCHAR(255)  NOT NULL, -- CBC, LFT, ECG, etc.
    clinical_indication TEXT,
    urgency           referral_urgency NOT NULL DEFAULT 'routine',
    status            investigation_status NOT NULL DEFAULT 'ordered',

    -- Result Data
    result_summary    TEXT,
    is_abnormal       BOOLEAN       NOT NULL DEFAULT false,
    interpretation    TEXT,
    
    -- Timestamps
    ordered_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
    completed_at      TIMESTAMPTZ,
    reviewed_at       TIMESTAMPTZ,
    created_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX idx_investigations_visit    ON investigations(visit_id);
CREATE INDEX idx_investigations_patient  ON investigations(patient_id);
CREATE INDEX idx_investigations_doctor   ON investigations(doctor_id);
CREATE INDEX idx_investigations_status   ON investigations(status);
CREATE INDEX idx_investigations_test     ON investigations(test_name);
