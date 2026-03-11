-- Migration 007: Referrals

CREATE TABLE referrals (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id                    UUID             NOT NULL REFERENCES visits(id),
    patient_id                  UUID             NOT NULL REFERENCES patients(id),
    referring_doctor_id         UUID             NOT NULL REFERENCES users(id),
    referring_facility_id       UUID             NOT NULL REFERENCES facilities(id),
    target_facility_department_id UUID           NOT NULL REFERENCES facility_departments(id),
    urgency                     referral_urgency NOT NULL DEFAULT 'routine',
    reason                      TEXT             NOT NULL,
    icd10_code                  VARCHAR(10),
    status                      referral_status  NOT NULL DEFAULT 'initiated',
    acknowledged_at             TIMESTAMPTZ,
    acknowledged_by             UUID REFERENCES users(id),
    evaluated_at                TIMESTAMPTZ,
    closed_at                   TIMESTAMPTZ,
    expiry_threshold_hours      INT NOT NULL DEFAULT 72,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_ref_patient  ON referrals(patient_id);
CREATE INDEX idx_ref_doctor   ON referrals(referring_doctor_id);
CREATE INDEX idx_ref_status   ON referrals(status);
CREATE INDEX idx_ref_created  ON referrals(created_at);

CREATE TABLE referral_handoff_summaries (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    referral_id                 UUID NOT NULL UNIQUE REFERENCES referrals(id) ON DELETE CASCADE,
    patient_name                VARCHAR(200) NOT NULL,
    patient_cnic                VARCHAR(15),
    patient_age                 INT,
    patient_gender              gender_type NOT NULL,
    patient_phone               VARCHAR(20),
    chief_complaint             TEXT NOT NULL,
    symptoms_snapshot           JSONB NOT NULL,
    medical_history_snapshot    JSONB,
    chronic_conditions_snapshot JSONB,
    allergies_snapshot          JSONB,
    vitals_snapshot             JSONB NOT NULL,
    triage_priority             triage_priority NOT NULL,
    triage_matched_rules        JSONB,
    doctor_notes_snapshot       TEXT,
    diagnosis                   VARCHAR(255),
    icd10_code                  VARCHAR(10),
    medications_given           JSONB,
    referral_reason             TEXT NOT NULL,
    referral_urgency            referral_urgency NOT NULL,
    referring_doctor_name       VARCHAR(200) NOT NULL,
    referring_facility_name     VARCHAR(200) NOT NULL,
    referring_facility_code     VARCHAR(20) NOT NULL,
    snapshot_taken_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE referral_feedback (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    referral_id             UUID             NOT NULL UNIQUE REFERENCES referrals(id) ON DELETE CASCADE,
    rated_by                UUID             NOT NULL REFERENCES users(id),
    quality_rating          referral_quality NOT NULL,
    clinical_feedback       TEXT,
    improvement_suggestions TEXT,
    rated_at                TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_ref_fb_referral ON referral_feedback(referral_id);
CREATE INDEX idx_ref_fb_quality  ON referral_feedback(quality_rating);

CREATE TABLE referral_outcomes (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    referral_id         UUID NOT NULL UNIQUE REFERENCES referrals(id) ON DELETE CASCADE,
    outcome_type        VARCHAR(100) NOT NULL,
    outcome_details     TEXT,
    treating_doctor_id  UUID REFERENCES users(id),
    treatment_summary   TEXT,
    follow_up_plan      TEXT,
    recorded_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
