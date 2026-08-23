-- Core-Shared Master "Department Shift Mappings" — which shift group(s) a department runs (e.g.
-- Sewing -> Day Shift, Packing -> Night Shift). Many-to-many: a department can run more than one
-- shift (day + night), so this is a join table rather than a single shift_id column on departments.

CREATE TABLE department_shift_assignments (
  id             UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      UUID          NOT NULL REFERENCES tenants(id),
  department_id  UUID          NOT NULL REFERENCES departments(id),
  shift_id       UUID          NOT NULL REFERENCES tbl_shift(id),
  is_active      BOOLEAN       NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),
  UNIQUE (department_id, shift_id)
);

CREATE INDEX idx_dept_shift_tenant ON department_shift_assignments(tenant_id);
CREATE INDEX idx_dept_shift_department ON department_shift_assignments(department_id);
CREATE INDEX idx_dept_shift_shift ON department_shift_assignments(shift_id);

ALTER TABLE department_shift_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE department_shift_assignments FORCE ROW LEVEL SECURITY;

CREATE POLICY department_shift_assignments_tenant_isolation ON department_shift_assignments
  FOR ALL
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant', true)::uuid);
