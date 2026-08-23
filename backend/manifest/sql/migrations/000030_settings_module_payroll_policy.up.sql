-- Phase 1 of Settings Module (todos/Settings_Module_backend.md & db-blueprint/02-setting.md)
-- Creates the 7 payroll policy setting tables for tenant-wide leave, bonus, tax, severance & seniority rules.

CREATE TABLE IF NOT EXISTS annual_leave_payment_setting (
  tenant_id                       UUID          PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  policy_type                     VARCHAR(30)   NOT NULL DEFAULT 'NONE',
  fixed_month                     SMALLINT,
  anniversary_interval_months     SMALLINT,
  payout_rate_basis               VARCHAR(40)   NOT NULL DEFAULT 'BASIC_WAGE',
  used_leave_rate_basis           VARCHAR(40)   NOT NULL DEFAULT 'BASIC_WAGE',
  termination_rate_basis          VARCHAR(40)   NOT NULL DEFAULT 'BASIC_WAGE',
  avg12m_include_overtime         BOOLEAN       NOT NULL DEFAULT FALSE,
  avg12m_include_bonus            BOOLEAN       NOT NULL DEFAULT FALSE,
  avg12m_include_allowance        BOOLEAN       NOT NULL DEFAULT FALSE,
  created_at                      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at                      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by                      UUID          REFERENCES users(id),
  updated_by                      UUID          REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS annual_leave_entitle_setting (
  id                              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                       UUID          NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  start_year                      INTEGER       NOT NULL DEFAULT 0,
  annual_leave_amount_per_year    DECIMAL(5,2)  NOT NULL DEFAULT 18.00,
  created_at                      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at                      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by                      UUID          REFERENCES users(id),
  updated_by                      UUID          REFERENCES users(id),
  CONSTRAINT idx_annual_leave_entitle_tenant_year UNIQUE (tenant_id, start_year)
);

CREATE TABLE IF NOT EXISTS seniority_bonus_setting (
  id                              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                       UUID          NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  seniority_start_year            INTEGER       NOT NULL DEFAULT 0,
  seniority_bonus_per_month       DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  created_at                      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at                      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by                      UUID          REFERENCES users(id),
  updated_by                      UUID          REFERENCES users(id),
  CONSTRAINT idx_seniority_bonus_tenant_year UNIQUE (tenant_id, seniority_start_year)
);

CREATE TABLE IF NOT EXISTS salary_tax_setting (
  id                              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                       UUID          NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  start_amount                    DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  rate_by_percentage              DECIMAL(5,2)  NOT NULL DEFAULT 0.00,
  deduction_allowance             DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  created_at                      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at                      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by                      UUID          REFERENCES users(id),
  updated_by                      UUID          REFERENCES users(id),
  CONSTRAINT idx_salary_tax_tenant_amount UNIQUE (tenant_id, start_amount)
);

CREATE TABLE IF NOT EXISTS maternity_leave_payment_setting (
  tenant_id                       UUID          PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  is_separated                    BOOLEAN       NOT NULL DEFAULT FALSE,
  min_seniority_years             DECIMAL(4,2)  NOT NULL DEFAULT 1.00,
  payment_multiplier              DECIMAL(4,2)  NOT NULL DEFAULT 1.50,
  avg12m_include_overtime         BOOLEAN       NOT NULL DEFAULT FALSE,
  avg12m_include_bonus            BOOLEAN       NOT NULL DEFAULT FALSE,
  avg12m_include_allowance        BOOLEAN       NOT NULL DEFAULT FALSE,
  created_at                      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at                      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by                      UUID          REFERENCES users(id),
  updated_by                      UUID          REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS contract_severance_setting (
  tenant_id                       UUID          PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  is_separate                     BOOLEAN       NOT NULL DEFAULT TRUE,
  last_salary_included            BOOLEAN       NOT NULL DEFAULT TRUE,
  probation_severance_enabled     BOOLEAN       NOT NULL DEFAULT FALSE,
  contract_severance_enabled      BOOLEAN       NOT NULL DEFAULT TRUE,
  include_termination_payment     BOOLEAN       NOT NULL DEFAULT TRUE,
  separated_severance_included    BOOLEAN       NOT NULL DEFAULT TRUE,
  separated_leave_included        BOOLEAN       NOT NULL DEFAULT TRUE,
  separated_indemnity_included    BOOLEAN       NOT NULL DEFAULT TRUE,
  created_at                      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at                      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by                      UUID          REFERENCES users(id),
  updated_by                      UUID          REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS seniority_payment_setting (
  tenant_id                             UUID          PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  seniority_payment_day_per_semester  DECIMAL(4,2)  NOT NULL DEFAULT 7.50,
  minimum_working_days_threshold       INTEGER       NOT NULL DEFAULT 21,
  is_separated                          BOOLEAN       NOT NULL DEFAULT TRUE,
  separated_seniority_included          BOOLEAN       NOT NULL DEFAULT TRUE,
  separated_wage_included               BOOLEAN       NOT NULL DEFAULT TRUE,
  separated_bonus_included              BOOLEAN       NOT NULL DEFAULT TRUE,
  separated_allowance_included          BOOLEAN       NOT NULL DEFAULT TRUE,
  created_at                            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at                            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by                            UUID          REFERENCES users(id),
  updated_by                            UUID          REFERENCES users(id)
);
