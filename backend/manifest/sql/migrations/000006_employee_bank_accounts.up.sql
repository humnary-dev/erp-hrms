-- §3.5. account_no is PII, encrypted at rest by Phase 2's gdb field hook.

CREATE TABLE employee_bank_accounts (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id       UUID          NOT NULL REFERENCES employees(id),
  account_holder    VARCHAR(120)  NOT NULL,
  bank_name         VARCHAR(80)   NOT NULL,
  account_no        TEXT          NOT NULL,  -- encrypted at rest
  ifsc_code         VARCHAR(12),
  swift_code        VARCHAR(12),
  account_type      VARCHAR(20)   NOT NULL DEFAULT 'SAVINGS',
  split_pct         NUMERIC(5,2)  NOT NULL DEFAULT 100.00,  -- must sum to 100 across all active accounts (§5.5)
  is_primary        BOOLEAN       NOT NULL DEFAULT TRUE,
  is_active         BOOLEAN       NOT NULL DEFAULT TRUE,
  verified_at       TIMESTAMPTZ,
  verified_by       UUID          REFERENCES users(id),
  created_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
  tenant_id         UUID          NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_bank_accounts_employee ON employee_bank_accounts(employee_id);
