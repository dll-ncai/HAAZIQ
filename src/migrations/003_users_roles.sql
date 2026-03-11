-- Migration 003: Users and Roles

CREATE TABLE roles (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        user_role   NOT NULL UNIQUE,
    description TEXT,
    permissions JSONB       NOT NULL DEFAULT '{}',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE users (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username            VARCHAR(100) NOT NULL UNIQUE,
    email               VARCHAR(255) NOT NULL UNIQUE,
    password_hash       VARCHAR(255) NOT NULL,
    role_id             UUID         NOT NULL REFERENCES roles(id),
    status              user_status  NOT NULL DEFAULT 'active',
    last_login_at       TIMESTAMPTZ,
    password_changed_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX idx_users_role   ON users(role_id);
CREATE INDEX idx_users_status ON users(status);

CREATE TABLE staff_profiles (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID         NOT NULL UNIQUE REFERENCES users(id),
    full_name       VARCHAR(200) NOT NULL,
    cnic            VARCHAR(15)  UNIQUE,
    phone           VARCHAR(20),
    designation     VARCHAR(100),
    specialization  VARCHAR(100),
    facility_id     UUID REFERENCES facilities(id),
    department_id   UUID REFERENCES departments(id),
    license_number  VARCHAR(50),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX idx_staff_facility   ON staff_profiles(facility_id);
CREATE INDEX idx_staff_department ON staff_profiles(department_id);
