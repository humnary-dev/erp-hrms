ALTER TABLE position_history DROP CONSTRAINT IF EXISTS fk_poshistory_shift;
ALTER TABLE employees DROP CONSTRAINT IF EXISTS fk_employees_shift;
DROP TABLE IF EXISTS tbl_shift;
