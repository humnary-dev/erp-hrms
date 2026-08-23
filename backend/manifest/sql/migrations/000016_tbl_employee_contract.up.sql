-- §3.15. employment_contract_id FKs into tbl_employment_contract, defined in 000002 alongside
-- employees — the original blocker (docs/DECISIONS.md §1) is already resolved by that point.

CREATE TABLE tbl_employee_contract (
  id                        UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id               UUID          NOT NULL REFERENCES employees(id),
  employment_contract_id    UUID          REFERENCES tbl_employment_contract(id),
  contract_from             DATE,
  contract_to               DATE,
  duration                  SMALLINT,                -- months
  status                    VARCHAR(20)   NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','EXPIRED','RENEWED','TERMINATED')),
  basic_salary              DECIMAL(12,2),
  created_at                TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by                UUID          NOT NULL REFERENCES users(id),
  updated_at                TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_by                UUID          NOT NULL REFERENCES users(id),
  tenant_id                 UUID          NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_emp_contract_employee ON tbl_employee_contract(employee_id, contract_from DESC);
