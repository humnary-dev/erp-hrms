ALTER TABLE tbl_employment_contract
  DROP COLUMN IF EXISTS next_contract_duration_months,
  DROP COLUMN IF EXISTS next_employment_contract_id;
