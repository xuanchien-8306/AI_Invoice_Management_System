-- V3: Invoices (3 Independent Status Axes + SoD), Line Items, Tax Summaries, Files, Revisions

CREATE TABLE invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    supplier_id UUID REFERENCES suppliers (id),
    expense_category_id UUID REFERENCES expense_categories (id),
    invoice_type VARCHAR(20) NOT NULL DEFAULT 'STANDARD'
        CHECK (invoice_type IN ('STANDARD', 'ADJUSTMENT', 'REPLACEMENT')),
    reference_invoice_id UUID REFERENCES invoices (id),
    invoice_series VARCHAR(30),
    invoice_number VARCHAR(20),
    tax_authority_code VARCHAR(100),
    lookup_code VARCHAR(100),
    issue_date DATE,
    due_date DATE,
    seller_name_raw VARCHAR(255),
    seller_tax_code VARCHAR(20),
    seller_address_raw TEXT,
    seller_bank_account_raw VARCHAR(50),
    buyer_name_raw VARCHAR(255),
    buyer_tax_code VARCHAR(20),
    currency_code VARCHAR(3) NOT NULL DEFAULT 'VND',
    exchange_rate NUMERIC(12, 4) NOT NULL DEFAULT 1.0000,
    subtotal NUMERIC(18, 2),
    invoice_discount_amount NUMERIC(18, 2) NOT NULL DEFAULT 0,
    vat_amount NUMERIC(18, 2),
    other_fees_amount NUMERIC(18, 2) NOT NULL DEFAULT 0,
    total_amount NUMERIC(18, 2),
    amount_in_words TEXT,
    paid_amount NUMERIC(18, 2) NOT NULL DEFAULT 0,
    remaining_amount NUMERIC(18, 2) NOT NULL DEFAULT 0,
    processing_status VARCHAR(25) NOT NULL DEFAULT 'UPLOADED'
        CHECK (processing_status IN ('UPLOADED', 'AI_PROCESSING', 'NEEDS_REVIEW', 'AI_FAILED', 'VERIFIED', 'VOIDED')),
    approval_status VARCHAR(25) NOT NULL DEFAULT 'NOT_SUBMITTED'
        CHECK (approval_status IN ('NOT_SUBMITTED', 'PENDING_APPROVAL', 'APPROVED', 'REVISION_REQUESTED', 'REJECTED')),
    payment_status VARCHAR(25) NOT NULL DEFAULT 'UNPAID'
        CHECK (payment_status IN ('UNPAID', 'PARTIALLY_PAID', 'PAID')),
    extraction_source VARCHAR(20) NOT NULL DEFAULT 'AI_VISION',
    notes TEXT,
    void_reason TEXT,
    created_by UUID NOT NULL REFERENCES users (id),
    submitted_by UUID REFERENCES users (id),
    approved_by UUID REFERENCES users (id),
    approved_at TIMESTAMPTZ,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_invoices_paid_bounds CHECK (paid_amount >= 0 AND (total_amount IS NULL OR paid_amount <= total_amount)),
    CONSTRAINT chk_invoices_sod_approval CHECK (
        approved_by IS NULL OR (
            approved_by <> created_by
            AND (submitted_by IS NULL OR approved_by <> submitted_by)
        )
    )
);

CREATE UNIQUE INDEX uq_invoices_active_business_key
    ON invoices (seller_tax_code, invoice_series, invoice_number)
    WHERE processing_status <> 'VOIDED'
      AND seller_tax_code IS NOT NULL
      AND invoice_number IS NOT NULL;

CREATE INDEX idx_invoices_statuses_due
    ON invoices (processing_status, approval_status, payment_status, due_date);

CREATE INDEX idx_invoices_supplier_issue
    ON invoices (supplier_id, issue_date);

CREATE TABLE invoice_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID NOT NULL REFERENCES invoices (id) ON DELETE CASCADE,
    line_no INT NOT NULL,
    item_name TEXT NOT NULL,
    unit VARCHAR(50),
    quantity NUMERIC(15, 4),
    unit_price NUMERIC(18, 2),
    discount_amount NUMERIC(18, 2) NOT NULL DEFAULT 0,
    line_subtotal NUMERIC(18, 2) NOT NULL,
    tax_rate_code VARCHAR(20) NOT NULL REFERENCES tax_rates (code),
    vat_amount NUMERIC(18, 2) NOT NULL,
    line_total NUMERIC(18, 2) NOT NULL,
    CONSTRAINT uq_invoice_items_line_no UNIQUE (invoice_id, line_no)
);

CREATE INDEX idx_invoice_items_invoice_tax ON invoice_items (invoice_id, tax_rate_code);

CREATE TABLE invoice_tax_summaries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID NOT NULL REFERENCES invoices (id) ON DELETE CASCADE,
    tax_rate_code VARCHAR(20) NOT NULL REFERENCES tax_rates (code),
    taxable_amount NUMERIC(18, 2) NOT NULL,
    vat_amount NUMERIC(18, 2) NOT NULL,
    total_with_vat NUMERIC(18, 2) NOT NULL,
    CONSTRAINT uq_invoice_tax_summaries UNIQUE (invoice_id, tax_rate_code)
);

CREATE TABLE invoice_files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID NOT NULL REFERENCES invoices (id),
    original_filename VARCHAR(255) NOT NULL,
    object_key VARCHAR(255) NOT NULL UNIQUE,
    mime_type VARCHAR(100) NOT NULL,
    file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes > 0),
    page_count INT NOT NULL DEFAULT 1,
    sha256_hash VARCHAR(64) NOT NULL,
    page_order INT NOT NULL DEFAULT 1,
    uploaded_by UUID NOT NULL REFERENCES users (id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_invoice_files_invoice ON invoice_files (invoice_id);
CREATE INDEX idx_invoice_files_sha256 ON invoice_files (sha256_hash);

CREATE TABLE invoice_revisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID NOT NULL REFERENCES invoices (id),
    revision_no INT NOT NULL,
    trigger_event VARCHAR(30) NOT NULL
        CHECK (trigger_event IN ('VERIFIED', 'SUBMITTED', 'REVISION_RESUBMITTED', 'APPROVED', 'REVOKED', 'VOIDED')),
    snapshot_json JSONB NOT NULL,
    reason TEXT,
    created_by UUID NOT NULL REFERENCES users (id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_invoice_revisions_no UNIQUE (invoice_id, revision_no)
);

CREATE INDEX idx_invoice_revisions_invoice_created ON invoice_revisions (invoice_id, created_at DESC);
