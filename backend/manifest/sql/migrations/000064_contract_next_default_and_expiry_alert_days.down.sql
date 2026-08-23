ALTER TABLE profile_setting
  DROP COLUMN IF EXISTS contract_expiry_alert_days;

UPDATE tbl_employment_contract
SET next_employment_contract_id = '00000000-0000-0000-0000-000000000601'
WHERE code = 'FDC';
