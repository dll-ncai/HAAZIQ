-- Migration 004: Patients

CREATE TABLE patients (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    mrn                     VARCHAR(20)  NOT NULL UNIQUE,
    first_name              VARCHAR(100) NOT NULL,
    last_name               VARCHAR(100) NOT NULL,
    cnic                    VARCHAR(15)  UNIQUE,
    date_of_birth           DATE,
    age_years               INT,
    gender                  gender_type  NOT NULL,
    blood_group             blood_group_type DEFAULT 'unknown',
    phone                   VARCHAR(20),
    address                 TEXT,
    city                    VARCHAR(100) DEFAULT 'Islamabad',
    emergency_contact_name  VARCHAR(200),
    emergency_contact_phone VARCHAR(20),
    registered_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
    registered_by           UUID REFERENCES users(id),
    facility_id             UUID REFERENCES facilities(id),
    is_active               BOOLEAN NOT NULL DEFAULT true,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_patients_mrn   ON patients(mrn);
CREATE INDEX idx_patients_cnic         ON patients(cnic);
CREATE INDEX idx_patients_name         ON patients(last_name, first_name);
CREATE INDEX idx_patients_phone        ON patients(phone);
CREATE INDEX idx_patients_facility     ON patients(facility_id);

CREATE TABLE allergies (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id  UUID           NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    allergen    VARCHAR(255)   NOT NULL,
    reaction    VARCHAR(255),
    severity    severity_level NOT NULL DEFAULT 'moderate',
    recorded_by UUID REFERENCES users(id),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_allergies_patient ON allergies(patient_id);

CREATE TABLE chronic_conditions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id      UUID         NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    condition_name  VARCHAR(255) NOT NULL,
    icd10_code      VARCHAR(10),
    diagnosed_date  DATE,
    status          VARCHAR(50)  NOT NULL DEFAULT 'active',
    notes           TEXT,
    recorded_by     UUID REFERENCES users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_chronic_patient ON chronic_conditions(patient_id);
