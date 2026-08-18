-- 1. Contract Stage Configuration Table (Tenant-scoped policy)
CREATE TABLE IF NOT EXISTS employment_contract_stage_setting (
  tenant_id                        UUID        PRIMARY KEY REFERENCES tenants(id),
  probation_duration_months        SMALLINT    NOT NULL DEFAULT 2,
  fdc_renewal_duration_months      SMALLINT    NOT NULL DEFAULT 6,
  fdc_cumulative_cap_months        SMALLINT    NOT NULL DEFAULT 24,
  fdc_bridge_duration_months       SMALLINT    NOT NULL DEFAULT 2,
  auto_convert_to_permanent_at_cap BOOLEAN     NOT NULL DEFAULT TRUE,
  probation_contract_type_id       UUID        REFERENCES tbl_employment_contract(id),
  fdc_contract_type_id             UUID        REFERENCES tbl_employment_contract(id),
  permanent_contract_type_id       UUID        REFERENCES tbl_employment_contract(id),
  updated_at                       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by                       UUID        REFERENCES users(id)
);

-- Seed default stage setting for existing tenants if any
INSERT INTO employment_contract_stage_setting (
  tenant_id,
  probation_duration_months,
  fdc_renewal_duration_months,
  fdc_cumulative_cap_months,
  fdc_bridge_duration_months,
  auto_convert_to_permanent_at_cap
)
SELECT
  id,
  2,
  6,
  24,
  2,
  TRUE
FROM tenants
ON CONFLICT (tenant_id) DO NOTHING;

-- 2. Contract Evaluation & Worker Confirmation Pipeline
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'contract_eval_status') THEN
    CREATE TYPE contract_eval_status AS ENUM (
      'PENDING_EVALUATION',
      'SUPERVISOR_EVALUATED',
      'MGMT_APPROVED',
      'MGMT_REJECTED',
      'PENDING_WORKER_ACCEPTANCE',
      'WORKER_ACCEPTED',
      'WORKER_DECLINED',
      'COMPLETED_RENEWED',
      'COMPLETED_ENDED'
    );
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS tbl_contract_evaluation (
  id                            UUID                 PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                     UUID                 NOT NULL REFERENCES tenants(id),
  employee_id                   UUID                 NOT NULL REFERENCES employees(id),
  current_contract_id           UUID                 NOT NULL REFERENCES tbl_employee_contract(id),
  target_employment_contract_id UUID                 REFERENCES tbl_employment_contract(id),
  status                        contract_eval_status NOT NULL DEFAULT 'PENDING_EVALUATION',
  
  -- Next Contract Suggestion (from Stage Setting Engine)
  suggested_contract_type_id    UUID                 REFERENCES tbl_employment_contract(id),
  suggested_duration_months     INT,
  suggested_contract_from       DATE,
  suggested_contract_to         DATE,
  is_udc_cap_reached            BOOLEAN              NOT NULL DEFAULT FALSE,
  
  -- Supervisor Performance Review
  attendance_rate               NUMERIC(5,2),        -- e.g. 98.50%
  disciplinary_count            INT                  NOT NULL DEFAULT 0,
  supervisor_score              NUMERIC(5,2),        -- 0 - 100
  supervisor_recommendation     VARCHAR(30),         -- 'RENEW', 'RENEW_WITH_PROMOTION', 'END'
  supervisor_notes              TEXT,
  evaluated_by                  UUID                 REFERENCES users(id),
  evaluated_at                  TIMESTAMPTZ,
  
  -- Management Decision
  mgmt_decision                 VARCHAR(30),         -- 'APPROVE_RENEWAL', 'AUTO_UDC', 'TERMINATE'
  proposed_basic_salary         NUMERIC(12,2),
  proposed_duration_months      INT,
  proposed_start_date           DATE,
  proposed_end_date             DATE,
  mgmt_decided_by               UUID                 REFERENCES users(id),
  mgmt_decided_at               TIMESTAMPTZ,
  
  -- Worker Mobile Confirmation Log
  worker_decision               VARCHAR(20),         -- 'ACCEPTED', 'DECLINED'
  worker_decision_at            TIMESTAMPTZ,
  worker_signature_data         TEXT,
  
  created_at                    TIMESTAMPTZ          NOT NULL DEFAULT NOW(),
  updated_at                    TIMESTAMPTZ          NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contract_eval_tenant_status ON tbl_contract_evaluation(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_contract_eval_employee ON tbl_contract_evaluation(employee_id);
