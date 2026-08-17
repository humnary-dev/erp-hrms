DROP INDEX IF EXISTS idx_production_lines_supervisor;
DROP INDEX IF EXISTS idx_departments_supervisor;
DROP INDEX IF EXISTS idx_plants_supervisor;

ALTER TABLE production_lines DROP COLUMN IF EXISTS supervisor_employee_id;
ALTER TABLE departments DROP COLUMN IF EXISTS supervisor_employee_id;
ALTER TABLE plants DROP COLUMN IF EXISTS supervisor_employee_id;
