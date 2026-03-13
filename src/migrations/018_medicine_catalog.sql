-- Migration 018: Medicine Catalog and Structured Prescribing

-- Table for master medicine list
CREATE TABLE medicine_catalog (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(255) NOT NULL,
    formula         VARCHAR(255),
    generic_name    VARCHAR(255),
    dosage_form     VARCHAR(100), -- tablet, capsule, syrup, injection, etc.
    default_strength VARCHAR(100),
    is_active       BOOLEAN DEFAULT true,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_med_name ON medicine_catalog(name);
CREATE INDEX idx_med_formula ON medicine_catalog(formula);

-- Table for doctor favorites
CREATE TABLE favorite_medicines (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doctor_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    medicine_id     UUID NOT NULL REFERENCES medicine_catalog(id) ON DELETE CASCADE,
    usage_count     INT DEFAULT 0,
    last_used_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(doctor_id, medicine_id)
);

-- Enhance prescription items with structured fields
ALTER TABLE prescription_items 
ADD COLUMN medicine_id      UUID REFERENCES medicine_catalog(id),
ADD COLUMN strength         VARCHAR(100),
ADD COLUMN dosage_form      VARCHAR(100),
ADD COLUMN quantity         VARCHAR(50),
ADD COLUMN is_in_house      BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN administered_at  TIMESTAMPTZ;

-- Seed some common medicines
INSERT INTO medicine_catalog (name, formula, generic_name, dosage_form, default_strength) VALUES
('Panadol', 'Paracetamol', 'Paracetamol', 'tablet', '500mg'),
('Calpol', 'Paracetamol', 'Paracetamol', 'syrup', '250mg/5ml'),
('Augmentin', 'Amoxicillin + Clavulanate', 'Amoxicillin + Clavulanate', 'tablet', '625mg'),
('Amoxil', 'Amoxicillin', 'Amoxicillin', 'capsule', '500mg'),
('Brufen', 'Ibuprofen', 'Ibuprofen', 'tablet', '400mg'),
('Disprin', 'Aspirin', 'Aspirin', 'tablet', '300mg'),
('Ventolin', 'Salbutamol', 'Salbutamol', 'inhaler', '100mcg'),
('Gravinate', 'Dimenhydrinate', 'Dimenhydrinate', 'tablet', '50mg'),
('Flagyl', 'Metronidazole', 'Metronidazole', 'tablet', '400mg'),
('Rocephin', 'Ceftriaxone', 'Ceftriaxone', 'injection', '1g');
