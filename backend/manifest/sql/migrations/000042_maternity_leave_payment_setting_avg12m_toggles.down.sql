ALTER TABLE maternity_leave_payment_setting
  DROP COLUMN IF EXISTS avg12m_include_meal_allowance,
  DROP COLUMN IF EXISTS avg12m_include_lunch_allowance,
  DROP COLUMN IF EXISTS avg12m_include_annual_leave_payment,
  DROP COLUMN IF EXISTS avg12m_include_contract_severance,
  DROP COLUMN IF EXISTS avg12m_include_seniority_payment,
  ADD COLUMN IF NOT EXISTS avg12m_include_overtime BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS avg12m_include_bonus BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS avg12m_include_allowance BOOLEAN NOT NULL DEFAULT false;
