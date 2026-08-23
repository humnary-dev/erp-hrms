ALTER TABLE position_history DROP CONSTRAINT IF EXISTS fk_poshistory_grade;
ALTER TABLE employees DROP CONSTRAINT IF EXISTS fk_employees_grade;
DROP TABLE IF EXISTS tbl_grade;
