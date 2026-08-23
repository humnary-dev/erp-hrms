ALTER TABLE maternity_leave_payment_setting
  DROP COLUMN IF EXISTS avg12m_include_overtime,
  DROP COLUMN IF EXISTS avg12m_include_bonus,
  DROP COLUMN IF EXISTS avg12m_include_allowance,
  ADD COLUMN IF NOT EXISTS avg12m_include_meal_allowance BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS avg12m_include_lunch_allowance BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS avg12m_include_annual_leave_payment BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS avg12m_include_contract_severance BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS avg12m_include_seniority_payment BOOLEAN NOT NULL DEFAULT false;
