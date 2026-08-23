-- §5.7: reference_no is "server-generated, race-safe sequence per dept/year"
-- (<TYPE_CODE>/<YEAR>/<DEPT>/<SEQ>, e.g. SP/2026/ASM3/0044). employee_disciplinary_records (000008)
-- has the reference_no column itself but nothing to generate it from — this is the same
-- SELECT-...-FOR-UPDATE counter pattern as employee_code_counters (000003), scoped by
-- (tenant, department, year) instead of (tenant, line).

CREATE TABLE disciplinary_reference_counters (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      UUID        NOT NULL REFERENCES tenants(id),
  department_id  UUID        NOT NULL REFERENCES departments(id),
  year           SMALLINT    NOT NULL,
  last_seq_no    INTEGER     NOT NULL DEFAULT 0,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_discipline_counter_scope
  ON disciplinary_reference_counters(tenant_id, department_id, year);

ALTER TABLE disciplinary_reference_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE disciplinary_reference_counters FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON disciplinary_reference_counters
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant', true)::uuid);
