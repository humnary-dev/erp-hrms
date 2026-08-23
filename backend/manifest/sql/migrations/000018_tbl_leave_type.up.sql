-- §3.17. Workforce-owned config; leave requests/balances that reference it live in MOD-03/MOD-07.

CREATE TABLE tbl_leave_type (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  name              VARCHAR(80)   NOT NULL,   -- e.g. "Annual Leave"
  other_name        VARCHAR(80),              -- alias / alternate name
  abbreviation      VARCHAR(10),              -- e.g. "AL", "SL"
  payment_by_percentage DECIMAL(5,2),         -- % of regular pay during this leave type
  deduct_from_annual_leave_entitle BOOLEAN NOT NULL DEFAULT FALSE,
  tenant_id         UUID          NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_leave_type_tenant ON tbl_leave_type(tenant_id);
