-- Board export Excel templates: position & compensation, transfer, and termination list exports.
ALTER TABLE tbl_template DROP CONSTRAINT IF EXISTS tbl_template_type_check;
ALTER TABLE tbl_template ADD CONSTRAINT tbl_template_type_check CHECK (type IN (
  'CONTRACT',
  'TERMINATION_LETTER',
  'DISCIPLINARY',
  'CONTRACT_EVALUATION',
  'EMPLOYEE_LIST',
  'EMPLOYEE_ID_CARD',
  'LABOR_MINISTRY_CERTIFICATION',
  'NSSF_FORM',
  'POSITION_COMPENSATION_REPORT',
  'TRANSFER_REPORT',
  'TERMINATION_REPORT',
  'POSITION_COMPENSATION_EXPORT',
  'TRANSFER_EXPORT',
  'TERMINATION_EXPORT'
));
