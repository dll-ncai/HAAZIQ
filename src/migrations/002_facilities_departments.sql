-- Migration 002: Facilities and Departments

CREATE TABLE facilities (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(200) NOT NULL,
    code        VARCHAR(20)  NOT NULL UNIQUE,
    type        VARCHAR(50)  NOT NULL DEFAULT 'BHU',
    address     TEXT,
    city        VARCHAR(100) DEFAULT 'Islamabad',
    phone       VARCHAR(20),
    is_active   BOOLEAN      NOT NULL DEFAULT true,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE departments (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    facility_id             UUID REFERENCES facilities(id),
    name                    VARCHAR(200) NOT NULL,
    code                    VARCHAR(20)  NOT NULL UNIQUE,
    category                VARCHAR(50),
    is_referral_destination BOOLEAN NOT NULL DEFAULT false,
    is_emergency_capable    BOOLEAN NOT NULL DEFAULT false,
    contact_phone           VARCHAR(20),
    contact_email           VARCHAR(255),
    is_active               BOOLEAN NOT NULL DEFAULT true,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_departments_facility ON departments(facility_id);
CREATE INDEX idx_departments_referral ON departments(is_referral_destination) WHERE is_referral_destination = true;

CREATE TABLE referral_facilities (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name              VARCHAR(200) NOT NULL,
    code              VARCHAR(20)  NOT NULL UNIQUE,
    type              VARCHAR(50)  NOT NULL DEFAULT 'secondary',
    sector            VARCHAR(20)  NOT NULL DEFAULT 'public',
    city              VARCHAR(100) NOT NULL DEFAULT 'Islamabad',
    address           TEXT,
    phone_main        VARCHAR(20),
    phone_referral    VARCHAR(20),
    accepts_emergency BOOLEAN NOT NULL DEFAULT true,
    access_notes      TEXT,
    is_active         BOOLEAN NOT NULL DEFAULT true,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE referral_departments (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name                 VARCHAR(200) NOT NULL,
    code                 VARCHAR(10)  NOT NULL UNIQUE,
    category             VARCHAR(50)  NOT NULL,
    is_emergency_capable BOOLEAN NOT NULL DEFAULT false,
    common_conditions    TEXT[],
    is_active            BOOLEAN NOT NULL DEFAULT true,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE facility_departments (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    facility_id     UUID NOT NULL REFERENCES referral_facilities(id) ON DELETE CASCADE,
    department_id   UUID NOT NULL REFERENCES referral_departments(id) ON DELETE CASCADE,
    contact_phone   VARCHAR(20),
    accepts_referrals  BOOLEAN NOT NULL DEFAULT true,
    accepts_emergency  BOOLEAN NOT NULL DEFAULT false,
    avg_wait_days   INT,
    priority_score  INT NOT NULL DEFAULT 50,
    notes           TEXT,
    is_active       BOOLEAN NOT NULL DEFAULT true,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_facility_department UNIQUE (facility_id, department_id)
);

CREATE INDEX idx_facdept_facility ON facility_departments(facility_id);
CREATE INDEX idx_facdept_department ON facility_departments(department_id);
