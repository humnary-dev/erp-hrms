-- §3.11. Many-to-many between employees and unions — replaces old employees.union_member/union_local_no.

CREATE TABLE tbl_union (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  name              VARCHAR(80)   NOT NULL,
  other_name        VARCHAR(80),    -- alias / alternate name
  local_no          VARCHAR(20),
  contribute_fee    DECIMAL(10,2),  -- membership fee
  tenant_id         UUID          NOT NULL REFERENCES tenants(id)
);

CREATE TABLE tbl_employee_union (
  id               UUID     PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id      UUID     NOT NULL REFERENCES employees(id),
  union_id         UUID     NOT NULL REFERENCES tbl_union(id),
  date_of_joined   DATE,
  dis_active       BOOLEAN  NOT NULL DEFAULT TRUE,  -- true = active membership
  tenant_id        UUID     NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_emp_union_employee ON tbl_employee_union(employee_id);
CREATE INDEX idx_emp_union_union    ON tbl_employee_union(union_id);
