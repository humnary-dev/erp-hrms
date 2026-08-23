ALTER TABLE contract_severance_setting
  DROP COLUMN IF EXISTS separated_severance_included,
  DROP COLUMN IF EXISTS separated_leave_included,
  DROP COLUMN IF EXISTS separated_indemnity_included,
  ADD COLUMN IF NOT EXISTS separated_meal_allowance_included BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS separated_lunch_allowance_included BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS separated_annual_leave_included BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS separated_maternity_leave_included BOOLEAN NOT NULL DEFAULT FALSE;
