-- Migration 021: Clinical Dispositions on Visits

-- We create a specific table for clinical dispositions to follow the triage_assessments pattern,
-- as there are many distinct fields related to the AI/GP decision loop that shouldn't bloat the visits table.

CREATE TABLE clinical_dispositions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id UUID NOT NULL UNIQUE REFERENCES visits(id) ON DELETE CASCADE,
    doctor_id UUID NOT NULL REFERENCES users(id),

    -- GP initial decision
    gp_initial_decision VARCHAR(50),
    gp_initial_reason TEXT,
    gp_initial_urgency_note TEXT,
    gp_initial_specialty VARCHAR(100),
    gp_initial_decision_timestamp TIMESTAMPTZ,

    -- AI recommendation
    ai_decision VARCHAR(50),
    ai_reasoning TEXT,
    ai_red_flags JSONB,
    ai_specialty VARCHAR(100),
    ai_confidence DECIMAL(4,3),
    ai_generated_at TIMESTAMPTZ,
    ai_raw_json JSONB,

    -- GP final decision
    gp_final_decision VARCHAR(50),
    gp_final_reason TEXT,
    gp_final_specialty VARCHAR(100),
    gp_final_decision_timestamp TIMESTAMPTZ,
    gp_changed_after_ai BOOLEAN,
    gp_change_reason TEXT,
    referral_summary TEXT,

    -- Specialist feedback placeholder
    specialist_feedback_status VARCHAR(50) DEFAULT 'pending',
    specialist_final_decision VARCHAR(50),
    specialist_referral_correct BOOLEAN,
    specialist_emergency_correct BOOLEAN,
    specialist_comments TEXT,
    specialist_reviewed_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_clinical_dispos_visit ON clinical_dispositions(visit_id);
