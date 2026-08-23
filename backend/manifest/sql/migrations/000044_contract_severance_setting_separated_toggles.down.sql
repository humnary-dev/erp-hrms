ALTER TABLE contract_severance_setting
  DROP COLUMN IF EXISTS separated_meal_allowance_included,
  DROP COLUMN IF EXISTS separated_lunch_allowance_included,
  DROP COLUMN IF EXISTS separated_annual_leave_included,
  DROP COLUMN IF EXISTS separated_maternity_leave_included,
  ADD COLUMN IF NOT EXISTS separated_severance_included BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS separated_leave_included BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS separated_indemnity_included BOOLEAN NOT NULL DEFAULT TRUE;
