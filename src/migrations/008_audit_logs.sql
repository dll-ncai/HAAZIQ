-- Migration 008: Audit Logs and AI Interactions

CREATE TABLE audit_logs (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    timestamp    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    user_id      UUID REFERENCES users(id),
    user_role    user_role,
    action       audit_action NOT NULL,
    module       VARCHAR(100) NOT NULL,
    entity_type  VARCHAR(100) NOT NULL,
    entity_id    UUID,
    before_value JSONB,
    after_value  JSONB,
    ip_address   INET,
    user_agent   TEXT,
    metadata     JSONB,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_timestamp ON audit_logs(timestamp);
CREATE INDEX idx_audit_user      ON audit_logs(user_id);
CREATE INDEX idx_audit_action    ON audit_logs(action);
CREATE INDEX idx_audit_module    ON audit_logs(module);
CREATE INDEX idx_audit_entity    ON audit_logs(entity_type, entity_id);

CREATE TABLE ai_interactions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id        UUID NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
    patient_id      UUID NOT NULL REFERENCES patients(id),
    doctor_id       UUID REFERENCES users(id),
    service_name    VARCHAR(100) NOT NULL,
    model_version   VARCHAR(50)  NOT NULL,
    input_data      JSONB NOT NULL,
    output_data     JSONB NOT NULL,
    confidence      DECIMAL(3,2),
    action          ai_action NOT NULL DEFAULT 'pending',
    override_reason TEXT,
    actioned_by     UUID REFERENCES users(id),
    actioned_at     TIMESTAMPTZ,
    latency_ms      INT,
    error_message   TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_ai_visit   ON ai_interactions(visit_id);
CREATE INDEX idx_ai_service ON ai_interactions(service_name);
CREATE INDEX idx_ai_action  ON ai_interactions(action);
