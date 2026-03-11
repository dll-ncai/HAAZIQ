-- Migration 006: Visits and Clinical Data

CREATE TABLE visits (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id      UUID         NOT NULL REFERENCES patients(id),
    appointment_id  UUID REFERENCES appointments(id),
    doctor_id       UUID REFERENCES users(id),
    facility_id     UUID         NOT NULL REFERENCES facilities(id),
    visit_date      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    status          visit_status NOT NULL DEFAULT 'waiting',
    chief_complaint TEXT,
    diagnosis       VARCHAR(255),
    icd10_code      VARCHAR(10),
    outcome         VARCHAR(100),
    started_at      TIMESTAMPTZ,
    completed_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_visits_patient  ON visits(patient_id);
CREATE INDEX idx_visits_doctor   ON visits(doctor_id);
CREATE INDEX idx_visits_date     ON visits(visit_date);
CREATE INDEX idx_visits_status   ON visits(status);

CREATE TABLE symptoms (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id       UUID           NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
    patient_id     UUID           NOT NULL REFERENCES patients(id),
    body_system    VARCHAR(100)   NOT NULL,
    symptom_name   VARCHAR(255)   NOT NULL,
    severity       severity_level NOT NULL DEFAULT 'moderate',
    duration_value INT,
    duration_unit  VARCHAR(20),
    free_text      TEXT,
    recorded_by    UUID REFERENCES users(id),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_symptoms_visit   ON symptoms(visit_id);
CREATE INDEX idx_symptoms_patient ON symptoms(patient_id);

CREATE TABLE vitals (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id            UUID         NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
    patient_id          UUID         NOT NULL REFERENCES patients(id),
    systolic_bp         INT,
    diastolic_bp        INT,
    heart_rate          INT,
    temperature_celsius DECIMAL(4,1),
    spo2_percent        DECIMAL(4,1),
    weight_kg           DECIMAL(5,1),
    respiratory_rate    INT,
    is_abnormal         BOOLEAN NOT NULL DEFAULT false,
    abnormal_flags      JSONB,
    recorded_by         UUID REFERENCES users(id),
    recorded_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_vitals_visit    ON vitals(visit_id);
CREATE INDEX idx_vitals_patient  ON vitals(patient_id);

CREATE TABLE triage_assessments (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id          UUID            NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
    patient_id        UUID            NOT NULL REFERENCES patients(id),
    vitals_id         UUID REFERENCES vitals(id),
    computed_priority triage_priority NOT NULL,
    composite_score   INT NOT NULL DEFAULT 0,
    vital_score       INT NOT NULL DEFAULT 0,
    symptom_score     INT NOT NULL DEFAULT 0,
    context_score     INT NOT NULL DEFAULT 0,
    matched_rules     JSONB NOT NULL DEFAULT '[]',
    red_flags_fired   JSONB NOT NULL DEFAULT '[]',
    suggested_specialty VARCHAR(100),
    routing           VARCHAR(50),
    override_priority triage_priority,
    override_reason   TEXT,
    overridden_by     UUID REFERENCES users(id),
    final_priority    triage_priority NOT NULL,
    evaluated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_triage_visit    ON triage_assessments(visit_id);
CREATE INDEX idx_triage_priority ON triage_assessments(final_priority);

CREATE TABLE doctor_notes (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id   UUID        NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
    doctor_id  UUID        NOT NULL REFERENCES users(id),
    note_type  VARCHAR(50) NOT NULL DEFAULT 'clinical',
    content    TEXT        NOT NULL,
    audio_url  TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_doctor_notes_visit ON doctor_notes(visit_id);

CREATE TABLE prescriptions (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id            UUID    NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
    patient_id          UUID    NOT NULL REFERENCES patients(id),
    doctor_id           UUID    NOT NULL REFERENCES users(id),
    notes               TEXT,
    has_interactions    BOOLEAN NOT NULL DEFAULT false,
    interaction_details JSONB,
    is_finalized        BOOLEAN NOT NULL DEFAULT false,
    finalized_at        TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_rx_visit   ON prescriptions(visit_id);
CREATE INDEX idx_rx_patient ON prescriptions(patient_id);

CREATE TABLE prescription_items (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    prescription_id  UUID         NOT NULL REFERENCES prescriptions(id) ON DELETE CASCADE,
    medication_name  VARCHAR(255) NOT NULL,
    generic_name     VARCHAR(255),
    dosage           VARCHAR(100) NOT NULL,
    frequency        VARCHAR(100) NOT NULL,
    duration_value   INT          NOT NULL,
    duration_unit    VARCHAR(20)  NOT NULL DEFAULT 'days',
    route            VARCHAR(50)  DEFAULT 'oral',
    instructions     TEXT,
    sort_order       INT NOT NULL DEFAULT 0,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_rx_items_prescription ON prescription_items(prescription_id);
