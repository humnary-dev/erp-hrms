-- Clean up broken/orphan shift_id references in employees and position_history
UPDATE employees
SET shift_id = NULL
WHERE shift_id IS NOT NULL
  AND shift_id NOT IN (SELECT id FROM tbl_shift);

UPDATE position_history
SET shift_id = NULL
WHERE shift_id IS NOT NULL
  AND shift_id NOT IN (SELECT id FROM tbl_shift);

-- Re-create foreign keys with ON DELETE SET NULL to prevent future broken references
ALTER TABLE employees DROP CONSTRAINT IF EXISTS fk_employees_shift;
ALTER TABLE employees ADD CONSTRAINT fk_employees_shift FOREIGN KEY (shift_id) REFERENCES tbl_shift(id) ON DELETE SET NULL;

ALTER TABLE position_history DROP CONSTRAINT IF EXISTS fk_poshistory_shift;
ALTER TABLE position_history ADD CONSTRAINT fk_poshistory_shift FOREIGN KEY (shift_id) REFERENCES tbl_shift(id) ON DELETE SET NULL;
