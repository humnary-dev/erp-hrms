-- §3.16. One row per tenant — remaining tenant-wide policy restrictions/defaults.

CREATE TABLE profile_setting (
  tenant_id             UUID          PRIMARY KEY REFERENCES tenants(id),
  age_restriction       SMALLINT      NOT NULL DEFAULT 18,    -- minimum hiring age, enforced at API layer
  national_id_length_restriction SMALLINT NOT NULL DEFAULT 8,  -- expected length of employees.national_id
  nssf_id_length_restriction SMALLINT  NOT NULL DEFAULT 14,   -- reserved: no nssf_id column on employees yet
  max_basic_wage_monthly DECIMAL(12,2) NOT NULL DEFAULT 3000, -- ceiling, enforced at API layer (not a DB CHECK)
  contract_end_pattern  VARCHAR(20)   NOT NULL DEFAULT 'NORMAL' CHECK (contract_end_pattern IN ('NORMAL','ROUND_DOWN_MONTH_END','DAY_THRESHOLD_SPLIT')),
  contract_end_day_threshold SMALLINT NOT NULL DEFAULT 15,    -- only consulted when contract_end_pattern = DAY_THRESHOLD_SPLIT
  auto_promote_basic_wage_monthly_follow_employment_contract_default_basic_wage_monthly BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_by            UUID          REFERENCES users(id)
);
