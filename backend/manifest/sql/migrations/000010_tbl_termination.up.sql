-- §3.9. One-to-one with employees, replacing the old employees.termination_date/reason columns.

CREATE TABLE tbl_termination (
  id                  UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id         UUID          NOT NULL UNIQUE REFERENCES employees(id),
  notice_date         DATE,
  termination_date    DATE          NOT NULL,
  termination_type    VARCHAR(20)   NOT NULL CHECK (termination_type IN ('RESIGNED','TERMINATED','ABANDONMENT')),
  termination_reason  TEXT          NOT NULL,
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by          UUID          NOT NULL REFERENCES users(id),
  tenant_id           UUID          NOT NULL REFERENCES tenants(id)
);

CREATE UNIQUE INDEX idx_termination_employee ON tbl_termination(employee_id);
CREATE INDEX idx_termination_tenant          ON tbl_termination(tenant_id);
