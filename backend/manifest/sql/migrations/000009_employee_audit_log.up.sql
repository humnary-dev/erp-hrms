-- §3.8. old_value/new_value are encrypted at rest by Phase 2's audit interceptor when field_name
-- is a PII field (consts.EncryptedFields).

CREATE TABLE employee_audit_log (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id       UUID          NOT NULL REFERENCES employees(id),
  action            VARCHAR(40)   NOT NULL,
  -- CREATE / UPDATE / TERMINATE / ARCHIVE / RESTORE / BIOMETRIC_ENROLL / DOC_UPLOAD /
  -- DISCIPLINARY_RECORD_CREATE / DISCIPLINARY_RECORD_UPDATE / DISCIPLINARY_SCAN_UPLOAD / EMP_CODE_REGENERATE
  field_name        VARCHAR(80),              -- null for whole-record actions
  old_value         TEXT,                     -- encrypted if PII field
  new_value         TEXT,                     -- encrypted if PII field
  changed_by        UUID          NOT NULL REFERENCES users(id),
  changed_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
  change_reason     TEXT,
  ip_address        INET,
  user_agent        TEXT,
  tenant_id         UUID          NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_audit_employee ON employee_audit_log(employee_id, changed_at DESC);
CREATE INDEX idx_audit_actor    ON employee_audit_log(changed_by, changed_at DESC);
