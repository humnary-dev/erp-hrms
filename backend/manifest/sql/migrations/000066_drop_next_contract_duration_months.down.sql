-- Migration 000066 down: Restore next_contract_duration_months on tbl_employment_contract
ALTER TABLE tbl_employment_contract
  ADD COLUMN IF NOT EXISTS next_contract_duration_months SMALLINT;
