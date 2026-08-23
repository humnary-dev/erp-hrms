-- Pay component catalog + tenant defaults + per-employee assignment — §3.4.

CREATE TABLE tbl_payment_setting (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  code              VARCHAR(40)   NOT NULL,  -- BASIC_WAGE, OVERTIME_WAGE, SUNDAY_WAGE, HOLIDAY_WAGE,
                                              -- OT_MEAL_ALLOWANCE, MEAL_ALLOWANCE, TRANSPORTATION_ALLOWANCE,
                                              -- ATTENDANCE_ALLOWANCE, SENIORITY_BONUS, POSITION_BONUS,
                                              -- SKILL_BONUS, PERFORMANCE_BONUS (category BENEFIT); SALARY_TAX,
                                              -- REFUND_PLAN, PREPAID, DEDUCTION, UNION_CONTRIBUTION (category LOSS);
                                              -- TOTAL_BASIC_WAGE, GROSS_PAY, NET_PAY (category TOTAL)
  name              VARCHAR(80)   NOT NULL,
  category          VARCHAR(10)   NOT NULL CHECK (category IN ('BENEFIT','LOSS','TOTAL')),
  calc_type         VARCHAR(20)   NOT NULL CHECK (calc_type IN ('FIXED_AMOUNT','FORMULA')),
  is_required       BOOLEAN       NOT NULL DEFAULT FALSE,  -- true blocks delete/deactivate at the API layer
  formula           TEXT,                    -- JavaScript, used when calc_type = FORMULA.
                                              -- Signature: (context, baseValue) => amount.
                                              -- MUST run sandboxed in a real V8 isolate (Phase 3) — no fs/network access.
  formula_version   SMALLINT      NOT NULL DEFAULT 1,  -- bumped only on a write that passes formula_test_cases
  formula_test_cases JSONB,                  -- required non-empty when calc_type = FORMULA
  formula_approved_by UUID          REFERENCES users(id),  -- must differ from updated_by (enforced at API layer)
  formula_approved_at TIMESTAMPTZ,
  display_order     SMALLINT,
  is_active         BOOLEAN       NOT NULL DEFAULT TRUE,
  updated_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_by        UUID          REFERENCES users(id),
  tenant_id         UUID          NOT NULL REFERENCES tenants(id)
);

CREATE UNIQUE INDEX idx_payment_setting_code ON tbl_payment_setting(tenant_id, code);

-- Tenant-wide default membership + base value for tbl_payment_setting lines — a one-time copy
-- template into tbl_employee_payment_setting, not a live default (§3.4 note).
CREATE TABLE tbl_company_payment_setting (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         UUID          NOT NULL REFERENCES tenants(id),
  payment_setting_id UUID         NOT NULL REFERENCES tbl_payment_setting(id),
  default_value     NUMERIC(12,2),  -- seeds tbl_employee_payment_setting.value on copy
  valid_from        DATE          NOT NULL,
  valid_to          DATE,           -- NULL = current default membership
  change_reason     VARCHAR(120),
  created_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by        UUID          NOT NULL REFERENCES users(id)
);

CREATE UNIQUE INDEX idx_company_payment_setting_current
  ON tbl_company_payment_setting(tenant_id, payment_setting_id) WHERE valid_to IS NULL;
CREATE INDEX idx_company_payment_setting_tenant
  ON tbl_company_payment_setting(tenant_id, valid_from DESC);

CREATE TABLE tbl_employee_payment_setting (
  id                    UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id           UUID          NOT NULL REFERENCES employees(id),
  payment_setting_id    UUID          NOT NULL REFERENCES tbl_payment_setting(id),
  value                 NUMERIC(12,2),  -- base amount/rate; input to the formula when calc_type = FORMULA
  valid_from            DATE          NOT NULL,
  valid_to              DATE,           -- NULL = current
  change_reason         VARCHAR(120),
  created_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by            UUID          NOT NULL REFERENCES users(id),
  approved_by           UUID          REFERENCES users(id),  -- must differ from created_by (§5.3, enforced at service layer)
  tenant_id             UUID          NOT NULL REFERENCES tenants(id)
);

CREATE UNIQUE INDEX idx_emp_payment_setting_current
  ON tbl_employee_payment_setting(employee_id, payment_setting_id) WHERE valid_to IS NULL;
CREATE INDEX idx_emp_payment_setting_employee
  ON tbl_employee_payment_setting(employee_id, valid_from DESC);
