DROP INDEX IF EXISTS idx_employment_contract_tenant_name_ci;
DROP INDEX IF EXISTS idx_shift_tenant_name_ci;
DROP INDEX IF EXISTS idx_skill_tenant_name_ci;
DROP INDEX IF EXISTS idx_position_tenant_name_ci;
DROP INDEX IF EXISTS idx_grade_tenant_name_ci;
DROP INDEX IF EXISTS idx_production_lines_tenant_plant_dept_name_ci;
DROP INDEX IF EXISTS idx_departments_tenant_plant_name_ci;
DROP INDEX IF EXISTS idx_plants_tenant_name_ci;

ALTER TABLE bulk_import_jobs DROP COLUMN IF EXISTS created_refs;
