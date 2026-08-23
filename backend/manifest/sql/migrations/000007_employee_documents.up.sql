-- §3.6. disciplinary_record_id is a forward reference — its target table doesn't exist until
-- 000008 — so it's created here as a plain UUID column with the FK constraint backfilled in
-- 000008_employee_disciplinary_records.up.sql, per the todo's own note on migration ordering.

CREATE TABLE employee_documents (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id       UUID          NOT NULL REFERENCES employees(id),
  doc_type          VARCHAR(40)   NOT NULL,
  -- e.g. ID_PROOF / ADDRESS_PROOF / EDUCATION / MEDICAL_FIT / BANK_PROOF / RELIEVING_LETTER / PHOTO / DISCIPLINARY_SCAN
  doc_label         VARCHAR(80)   NOT NULL,
  file_url          TEXT          NOT NULL,   -- encrypted blob reference
  file_hash         VARCHAR(64),              -- SHA-256 for integrity check
  mime_type         VARCHAR(60),
  expiry_date       DATE,                     -- null if no expiry
  is_verified       BOOLEAN       NOT NULL DEFAULT FALSE,
  verified_by       UUID          REFERENCES users(id),
  verified_at       TIMESTAMPTZ,
  uploaded_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
  uploaded_by       UUID          NOT NULL REFERENCES users(id),
  is_current        BOOLEAN       NOT NULL DEFAULT TRUE,  -- false when superseded
  disciplinary_record_id UUID,  -- FK to employee_disciplinary_records(id) added in 000008 (forward reference)
  tenant_id         UUID          NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_docs_employee  ON employee_documents(employee_id, doc_type);
CREATE INDEX idx_docs_expiry    ON employee_documents(expiry_date) WHERE expiry_date IS NOT NULL AND is_current = TRUE;
CREATE INDEX idx_docs_discipline ON employee_documents(disciplinary_record_id) WHERE disciplinary_record_id IS NOT NULL;
