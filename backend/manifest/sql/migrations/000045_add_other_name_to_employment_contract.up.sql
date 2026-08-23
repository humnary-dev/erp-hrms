-- Migration 000045: Add other_name (Khmer / Chinese Name) to tbl_employment_contract and tbl_employee_contract

ALTER TABLE tbl_employment_contract
  ADD COLUMN IF NOT EXISTS other_name VARCHAR(120);

ALTER TABLE tbl_employee_contract
  ADD COLUMN IF NOT EXISTS other_name VARCHAR(120);
