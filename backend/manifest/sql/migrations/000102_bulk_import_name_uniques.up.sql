-- Bulk import resolves lookup columns by human-readable name. Scoped unique indexes make
-- name→ID resolution deterministic and prevent auto-create from spawning duplicate-by-name rows
-- on re-import. tbl_nationality.name was already UNIQUE from 000002.

ALTER TABLE bulk_import_jobs
  ADD COLUMN IF NOT EXISTS created_refs JSONB;

CREATE UNIQUE INDEX IF NOT EXISTS idx_plants_tenant_name_ci
  ON plants (tenant_id, lower(name));

CREATE UNIQUE INDEX IF NOT EXISTS idx_departments_tenant_plant_name_ci
  ON departments (tenant_id, plant_id, lower(name));

CREATE UNIQUE INDEX IF NOT EXISTS idx_production_lines_tenant_plant_dept_name_ci
  ON production_lines (tenant_id, plant_id, department_id, lower(name));

CREATE UNIQUE INDEX IF NOT EXISTS idx_grade_tenant_name_ci
  ON tbl_grade (tenant_id, lower(name));

CREATE UNIQUE INDEX IF NOT EXISTS idx_position_tenant_name_ci
  ON tbl_position (tenant_id, lower(name));

CREATE UNIQUE INDEX IF NOT EXISTS idx_skill_tenant_name_ci
  ON tbl_skill (tenant_id, lower(name));

CREATE UNIQUE INDEX IF NOT EXISTS idx_shift_tenant_name_ci
  ON tbl_shift (tenant_id, lower(name));

CREATE UNIQUE INDEX IF NOT EXISTS idx_employment_contract_tenant_name_ci
  ON tbl_employment_contract (tenant_id, lower(name));
