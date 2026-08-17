ALTER TABLE plants ADD COLUMN IF NOT EXISTS supervisor_employee_id UUID REFERENCES employees(id) ON DELETE SET NULL;
ALTER TABLE departments ADD COLUMN IF NOT EXISTS supervisor_employee_id UUID REFERENCES employees(id) ON DELETE SET NULL;
ALTER TABLE production_lines ADD COLUMN IF NOT EXISTS supervisor_employee_id UUID REFERENCES employees(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_plants_supervisor ON plants(supervisor_employee_id);
CREATE INDEX IF NOT EXISTS idx_departments_supervisor ON departments(supervisor_employee_id);
CREATE INDEX IF NOT EXISTS idx_production_lines_supervisor ON production_lines(supervisor_employee_id);
