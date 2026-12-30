-- V2: Suppliers and Bank Accounts (Maker-Checker SoD)

CREATE TABLE suppliers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    supplier_type VARCHAR(30) NOT NULL DEFAULT 'DOMESTIC_ENTERPRISE'
        CHECK (supplier_type IN ('DOMESTIC_ENTERPRISE', 'HOUSEHOLD_BUSINESS', 'FOREIGN_VENDOR')),
    tax_code VARCHAR(20),
    normalized_tax_code VARCHAR(20),
    name VARCHAR(255) NOT NULL,
    address TEXT,
    contact_name VARCHAR(150),
    contact_phone VARCHAR(30),
    contact_email VARCHAR(150),
    default_payment_terms_days INT NOT NULL DEFAULT 30 CHECK (default_payment_terms_days >= 0),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED', 'BLACKLISTED')),
    status_reason TEXT,
    created_by UUID REFERENCES users (id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_suppliers_normalized_tax_code
    ON suppliers (normalized_tax_code)
    WHERE normalized_tax_code IS NOT NULL;

CREATE INDEX idx_suppliers_status_name ON suppliers (status, name);

CREATE TABLE supplier_bank_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    supplier_id UUID NOT NULL REFERENCES suppliers (id),
    bank_name VARCHAR(150) NOT NULL,
    branch_name VARCHAR(150),
    account_number VARCHAR(50) NOT NULL,
    account_holder VARCHAR(200) NOT NULL,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    proof_file_key VARCHAR(255),
    verification_status VARCHAR(30) NOT NULL DEFAULT 'PENDING_VERIFICATION'
        CHECK (verification_status IN ('PENDING_VERIFICATION', 'VERIFIED', 'REJECTED', 'INACTIVE')),
    rejection_reason TEXT,
    created_by UUID NOT NULL REFERENCES users (id),
    verified_by UUID REFERENCES users (id),
    verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_bank_account_maker_checker CHECK (verified_by IS NULL OR verified_by <> created_by),
    CONSTRAINT uq_supplier_bank_account UNIQUE (supplier_id, bank_name, account_number)
);

CREATE INDEX idx_supplier_bank_accounts_status ON supplier_bank_accounts (verification_status);
