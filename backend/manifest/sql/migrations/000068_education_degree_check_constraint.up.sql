-- employees.education_degree was freeform text (VARCHAR(80), no constraint) with zero existing
-- rows populated (confirmed before writing this migration — all 53 dev-seed employees are NULL),
-- so constraining it now to the 8 levels requested in
-- todos/MOD-01/Employee_List_Status_Filters_Department_Line_Treeview_backend_frontend.md's Open
-- Question 3 needs no data backfill. NULL stays allowed (not every employee record has this filled
-- in) — only non-null values are restricted to the fixed set.
ALTER TABLE employees ADD CONSTRAINT employees_education_degree_check
  CHECK (education_degree IS NULL OR education_degree IN (
    'BACHELOR', 'MASTER', 'PHD', 'DIPLOMA', 'CERTIFICATE',
    'HIGH_SCHOOL', 'MIDDLE_SCHOOL', 'ELEMENTARY_SCHOOL'
  ));
