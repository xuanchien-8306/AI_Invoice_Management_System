-- V5: Approval Rules & Steps, Payments (Idempotency), Immutable Audit Logs, Notifications

CREATE TABLE approval_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rule_name VARCHAR(150) NOT NULL,
    min_amount NUMERIC(18, 2) NOT NULL DEFAULT 0,
    max_amount NUMERIC(18, 2),
    step_order INT NOT NULL DEFAULT 1,
    approver_role VARCHAR(20) NOT NULL CHECK (approver_role IN ('MANAGER')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE approval_steps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID NOT NULL REFERENCES invoices (id),
    submission_round INT NOT NULL,
    step_order INT NOT NULL DEFAULT 1,
    required_role VARCHAR(20) NOT NULL,
    decision VARCHAR(25) NOT NULL DEFAULT 'PENDING'
        CHECK (decision IN ('PENDING', 'APPROVED', 'REVISION_REQUESTED', 'REJECTED', 'REVOKED')),
    approver_id UUID REFERENCES users (id),
    reason TEXT,
    decided_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_approval_steps_invoice_round ON approval_steps (invoice_id, submission_round);

CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID NOT NULL REFERENCES invoices (id),
    payment_date DATE NOT NULL,
    amount NUMERIC(18, 2) NOT NULL CHECK (amount > 0),
    payment_method VARCHAR(25) NOT NULL
        CHECK (payment_method IN ('BANK_TRANSFER', 'CASH', 'CORPORATE_CARD', 'OFFSET')),
    supplier_bank_account_id UUID REFERENCES supplier_bank_accounts (id),
    reference_no VARCHAR(100),
    receipt_object_key VARCHAR(255),
    status VARCHAR(20) NOT NULL DEFAULT 'CONFIRMED' CHECK (status IN ('CONFIRMED', 'VOIDED')),
    warning_acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
    void_reason TEXT,
    voided_by UUID REFERENCES users (id),
    voided_at TIMESTAMPTZ,
    idempotency_key VARCHAR(64) NOT NULL UNIQUE,
    created_by UUID NOT NULL REFERENCES users (id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_payments_invoice_status ON payments (invoice_id, status);
CREATE INDEX idx_payments_date ON payments (payment_date);

CREATE TABLE audit_logs (
    id BIGSERIAL PRIMARY KEY,
    entity_type VARCHAR(50) NOT NULL,
    entity_id VARCHAR(64) NOT NULL,
    action VARCHAR(60) NOT NULL,
    sensitivity_level VARCHAR(20) NOT NULL DEFAULT 'NORMAL'
        CHECK (sensitivity_level IN ('NORMAL', 'HIGH_SENSITIVITY')),
    actor_id UUID REFERENCES users (id),
    actor_role VARCHAR(20),
    ip_address VARCHAR(45),
    correlation_id VARCHAR(64),
    before_json JSONB,
    after_json JSONB,
    reason TEXT,
    prev_hash VARCHAR(64),
    record_hash VARCHAR(64) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_entity ON audit_logs (entity_type, entity_id);
CREATE INDEX idx_audit_logs_actor_created ON audit_logs (actor_id, created_at DESC);
CREATE INDEX idx_audit_logs_sensitivity_created ON audit_logs (sensitivity_level, created_at DESC);

CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_user_id UUID NOT NULL REFERENCES users (id),
    event_type VARCHAR(50) NOT NULL,
    title VARCHAR(200) NOT NULL,
    body TEXT NOT NULL,
    target_entity_type VARCHAR(50),
    target_entity_id UUID,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMPTZ,
    email_sent BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_recipient_unread ON notifications (recipient_user_id, is_read, created_at DESC);
