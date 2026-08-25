-- Revert tbl_template type check constraint to exclude EMPLOYEE_ID_CARD, LABOR_MINISTRY_CERTIFICATION, NSSF_FORM.
ALTER TABLE tbl_template DROP CONSTRAINT IF EXISTS tbl_template_type_check;
ALTER TABLE tbl_template ADD CONSTRAINT tbl_template_type_check CHECK (type IN (
  'CONTRACT',
  'TERMINATION_LETTER',
  'DISCIPLINARY',
  'CONTRACT_EVALUATION',
  'EMPLOYEE_LIST'
));
