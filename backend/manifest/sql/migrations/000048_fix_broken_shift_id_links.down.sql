ALTER TABLE position_history DROP CONSTRAINT IF EXISTS fk_poshistory_shift;
ALTER TABLE position_history ADD CONSTRAINT fk_poshistory_shift FOREIGN KEY (shift_id) REFERENCES tbl_shift(id);

ALTER TABLE employees DROP CONSTRAINT IF EXISTS fk_employees_shift;
ALTER TABLE employees ADD CONSTRAINT fk_employees_shift FOREIGN KEY (shift_id) REFERENCES tbl_shift(id);
