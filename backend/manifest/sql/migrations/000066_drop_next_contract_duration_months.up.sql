-- Migration 000066: Drop next_contract_duration_months from tbl_employment_contract
ALTER TABLE tbl_employment_contract
  DROP COLUMN IF EXISTS next_contract_duration_months;
