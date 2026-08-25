-- Add EMPLOYEE_LIST template type to tbl_template type check constraint.
ALTER TABLE tbl_template DROP CONSTRAINT IF EXISTS tbl_template_type_check;
ALTER TABLE tbl_template ADD CONSTRAINT tbl_template_type_check CHECK (type IN ('CONTRACT', 'TERMINATION_LETTER', 'DISCIPLINARY', 'CONTRACT_EVALUATION', 'EMPLOYEE_LIST'));
