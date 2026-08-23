-- Adds REDUNDANT (layoff/retrenchment, distinct from a voluntary RESIGNED or a disciplinary
-- TERMINATED) to tbl_termination.termination_type, per
-- todos/MOD-01/Employee_List_Status_Filters_Department_Line_Treeview_backend_frontend.md's
-- Open Question 2 — the employee-list "status" filter's new Resigned/Redundant options read this
-- column (joined against tbl_termination), not a change to employees.employee_status itself,
-- which stays a single TERMINATED value for every termination_type per termination.go's Terminate().

ALTER TABLE tbl_termination DROP CONSTRAINT tbl_termination_termination_type_check;
ALTER TABLE tbl_termination ADD CONSTRAINT tbl_termination_termination_type_check
  CHECK (termination_type IN ('RESIGNED', 'TERMINATED', 'ABANDONMENT', 'REDUNDANT'));
