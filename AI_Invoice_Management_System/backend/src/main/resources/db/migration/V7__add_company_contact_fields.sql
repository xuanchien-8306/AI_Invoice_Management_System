-- V7: Add contact_email and contact_phone to company_profile (non-destructive)
ALTER TABLE company_profile
    ADD COLUMN IF NOT EXISTS contact_email VARCHAR(150),
    ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(30);
