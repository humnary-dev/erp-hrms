-- §3.12. telephone is PII, encrypted at rest by Phase 2's gdb field hook.

CREATE TABLE tbl_employee_family (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id     UUID          NOT NULL REFERENCES employees(id),
  family_type     VARCHAR(20)   NOT NULL CHECK (family_type IN ('FATHER','MOTHER','SPOUSE','CHILD')),
  name            VARCHAR(120)  NOT NULL,
  other_name      VARCHAR(120),                 -- alias / maiden name
  date_of_birth   DATE,
  telephone       VARCHAR(20),                  -- encrypted
  job             VARCHAR(80),                  -- occupation
  tenant_id       UUID          NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_emp_family_employee ON tbl_employee_family(employee_id);
