-- Migration 005: Appointments

CREATE TABLE appointments (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id       UUID               NOT NULL REFERENCES patients(id),
    doctor_id        UUID               NOT NULL REFERENCES users(id),
    facility_id      UUID               NOT NULL REFERENCES facilities(id),
    appointment_date DATE               NOT NULL,
    time_slot_start  TIME               NOT NULL,
    time_slot_end    TIME               NOT NULL,
    type             appointment_type   NOT NULL DEFAULT 'walk_in',
    status           appointment_status NOT NULL DEFAULT 'scheduled',
    queue_position   INT,
    priority         triage_priority,
    notes            TEXT,
    booked_by        UUID REFERENCES users(id),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT no_double_booking UNIQUE (doctor_id, appointment_date, time_slot_start)
);

CREATE INDEX idx_appt_patient  ON appointments(patient_id);
CREATE INDEX idx_appt_doctor   ON appointments(doctor_id, appointment_date);
CREATE INDEX idx_appt_date     ON appointments(appointment_date);
CREATE INDEX idx_appt_status   ON appointments(status);
