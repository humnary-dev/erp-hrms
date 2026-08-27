ALTER TABLE tbl_employee_contract
  DROP COLUMN IF EXISTS report_generated_by,
  DROP COLUMN IF EXISTS report_generated_at,
  DROP COLUMN IF EXISTS report_file_hash,
  DROP COLUMN IF EXISTS report_file_url;