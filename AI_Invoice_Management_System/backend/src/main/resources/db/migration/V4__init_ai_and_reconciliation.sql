-- V4: AI Extraction Pipeline, Field Evaluations, Usage Logs, Reconciliation Alerts

CREATE TABLE ai_extraction_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID NOT NULL REFERENCES invoices (id),
    status VARCHAR(20) NOT NULL DEFAULT 'QUEUED'
        CHECK (status IN ('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'DEAD_LETTER')),
    attempt_count INT NOT NULL DEFAULT 0,
    max_attempts INT NOT NULL DEFAULT 3,
    locked_by VARCHAR(100),
    locked_until TIMESTAMPTZ,
    next_run_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    error_code VARCHAR(60),
    error_message TEXT,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_ai_jobs_active_invoice
    ON ai_extraction_jobs (invoice_id)
    WHERE status IN ('QUEUED', 'RUNNING');

CREATE INDEX idx_ai_jobs_status_next_run ON ai_extraction_jobs (status, next_run_at);
CREATE INDEX idx_ai_jobs_status_locked_until ON ai_extraction_jobs (status, locked_until);

CREATE TABLE ai_extraction_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID NOT NULL REFERENCES invoices (id),
    job_id UUID NOT NULL UNIQUE REFERENCES ai_extraction_jobs (id),
    attempt_no INT NOT NULL,
    provider VARCHAR(40) NOT NULL,
    model_name VARCHAR(80),
    prompt_version VARCHAR(30),
    raw_json JSONB NOT NULL,
    normalized_json JSONB NOT NULL,
    confidence_map JSONB NOT NULL,
    avg_confidence NUMERIC(4, 3),
    image_quality_warnings JSONB,
    processing_ms INT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ai_results_invoice_attempt ON ai_extraction_results (invoice_id, attempt_no DESC);

CREATE TABLE ai_field_evaluations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID NOT NULL REFERENCES invoices (id),
    extraction_result_id UUID NOT NULL REFERENCES ai_extraction_results (id),
    field_name VARCHAR(60) NOT NULL,
    ai_value TEXT,
    confirmed_value TEXT,
    is_exact_match BOOLEAN NOT NULL,
    ai_confidence NUMERIC(4, 3),
    evaluated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ai_eval_field_date ON ai_field_evaluations (field_name, evaluated_at);
CREATE INDEX idx_ai_eval_invoice ON ai_field_evaluations (invoice_id);

CREATE TABLE ai_usage_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID REFERENCES ai_extraction_jobs (id),
    invoice_id UUID REFERENCES invoices (id),
    provider VARCHAR(40) NOT NULL,
    model_name VARCHAR(80) NOT NULL,
    page_count INT,
    input_tokens INT NOT NULL DEFAULT 0,
    output_tokens INT NOT NULL DEFAULT 0,
    estimated_cost_usd NUMERIC(10, 6) NOT NULL DEFAULT 0,
    latency_ms INT,
    http_status INT,
    is_success BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ai_usage_created ON ai_usage_logs (created_at);
CREATE INDEX idx_ai_usage_provider_model ON ai_usage_logs (provider, model_name);

CREATE TABLE reconciliation_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID NOT NULL REFERENCES invoices (id),
    run_no INT NOT NULL,
    rule_code VARCHAR(60) NOT NULL,
    layer VARCHAR(20) NOT NULL CHECK (layer IN ('RULE_L1', 'CROSS_AI_L2')),
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('CRITICAL', 'WARNING', 'INFO')),
    blocking_policy VARCHAR(20) NOT NULL CHECK (blocking_policy IN ('HARD_BLOCK', 'SOFT_OVERRIDE', 'NON_BLOCKING')),
    field_name VARCHAR(60),
    message TEXT NOT NULL,
    details_json JSONB,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN'
        CHECK (status IN ('OPEN', 'ACKNOWLEDGED', 'OVERRIDDEN', 'RESOLVED')),
    override_reason TEXT,
    handled_by UUID REFERENCES users (id),
    handled_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reconciliation_invoice_status ON reconciliation_alerts (invoice_id, status, severity);
CREATE INDEX idx_reconciliation_invoice_policy ON reconciliation_alerts (invoice_id, blocking_policy);
