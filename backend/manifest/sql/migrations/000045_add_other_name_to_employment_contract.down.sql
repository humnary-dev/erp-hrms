-- Migration 000045 down: Drop other_name column from contract tables

ALTER TABLE tbl_employment_contract
  DROP COLUMN IF EXISTS other_name;

ALTER TABLE tbl_employee_contract
  DROP COLUMN IF EXISTS other_name;
