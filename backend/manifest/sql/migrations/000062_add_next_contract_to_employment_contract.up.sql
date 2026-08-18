-- Migration 000062: Add next_employment_contract_id and next_contract_duration_months to tbl_employment_contract
ALTER TABLE tbl_employment_contract
  ADD COLUMN IF NOT EXISTS next_employment_contract_id UUID REFERENCES tbl_employment_contract(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS next_contract_duration_months SMALLINT;

-- Seed default progression links for default tenant
-- PROBATION (00000000-0000-0000-0000-000000000602) -> FDC (00000000-0000-0000-0000-000000000603) with 6 months
UPDATE tbl_employment_contract
SET 
  default_duration_months = 2,
  next_employment_contract_id = '00000000-0000-0000-0000-000000000603',
  next_contract_duration_months = 6
WHERE code = 'PROBATION';

-- FDC (00000000-0000-0000-0000-000000000603) -> PERMANENT (00000000-0000-0000-0000-000000000601) with indefinite (null) duration
UPDATE tbl_employment_contract
SET 
  default_duration_months = 6,
  next_employment_contract_id = '00000000-0000-0000-0000-000000000601'
WHERE code = 'FDC';
