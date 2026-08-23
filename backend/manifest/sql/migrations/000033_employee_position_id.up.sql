-- Migration 000033: Add position_id to employees table and backfill from active position_history
-- Source of truth: db-blueprint/03-workforce.md §EMPLOYEES & todos/Position_Management_backend.md

ALTER TABLE employees
  ADD COLUMN IF NOT EXISTS position_id UUID REFERENCES tbl_position(id);

CREATE INDEX IF NOT EXISTS idx_employees_position ON employees(position_id);

-- Backfill position_id for existing employees from their active position_history (valid_to IS NULL)
UPDATE employees e
SET position_id = ph.position_id
FROM position_history ph
WHERE ph.employee_id = e.id
  AND ph.valid_to IS NULL
  AND e.position_id IS NULL;
