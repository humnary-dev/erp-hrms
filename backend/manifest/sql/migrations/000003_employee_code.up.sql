-- Employee code configuration, sequence counters, and full code-change history (§3.2). 3 schemes
-- only (NUMBER_ONLY / PREFIX_GLOBAL_NUMBER / PREFIX_LINE_SCOPED_NUMBER) — docs/DECISIONS.md §4.

CREATE TABLE employee_code_config (
  tenant_id             UUID          PRIMARY KEY REFERENCES tenants(id),
  scheme                VARCHAR(30)   NOT NULL DEFAULT 'PREFIX_GLOBAL_NUMBER' CHECK (scheme IN
                        ('NUMBER_ONLY','PREFIX_GLOBAL_NUMBER','PREFIX_LINE_SCOPED_NUMBER')),
  static_prefix         VARCHAR(20)   DEFAULT 'EMP',  -- used by PREFIX_GLOBAL_NUMBER only
  number_digit_length   SMALLINT      NOT NULL DEFAULT 5,  -- zero-padded width of the numeric portion
  separator             VARCHAR(3)    NOT NULL DEFAULT '-',
  transfer_line_change_emp_code BOOLEAN NOT NULL DEFAULT TRUE,  -- PREFIX_LINE_SCOPED_NUMBER only; no-op otherwise
  updated_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_by            UUID          REFERENCES users(id)
);

-- Sequence counters. line_id NULL = tenant-wide counter (NUMBER_ONLY / PREFIX_GLOBAL_NUMBER).
-- line_id set = per-line counter (PREFIX_LINE_SCOPED_NUMBER only).
CREATE TABLE employee_code_counters (
  id            UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     UUID          NOT NULL REFERENCES tenants(id),
  line_id       UUID          REFERENCES production_lines(id),
  last_seq_no   INTEGER       NOT NULL DEFAULT 0,
  updated_at    TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_codecounter_tenant_global ON employee_code_counters(tenant_id) WHERE line_id IS NULL;
CREATE UNIQUE INDEX idx_codecounter_tenant_line    ON employee_code_counters(tenant_id, line_id) WHERE line_id IS NOT NULL;

-- Every emp_code an employee has ever held (needed because line-scoped schemes regenerate it — §5.1).
CREATE TABLE employee_code_history (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id     UUID          NOT NULL REFERENCES employees(id),
  emp_code        VARCHAR(30)   NOT NULL,
  line_id         UUID          REFERENCES production_lines(id),  -- line context at time this code was assigned
  valid_from      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  valid_to        TIMESTAMPTZ,                                    -- NULL = current code
  change_reason   VARCHAR(30)   NOT NULL DEFAULT 'INITIAL_ASSIGN' CHECK (change_reason IN
                  ('INITIAL_ASSIGN','LINE_TRANSFER_REGEN')),
  tenant_id       UUID          NOT NULL REFERENCES tenants(id)
);

CREATE UNIQUE INDEX idx_emp_code_history_current ON employee_code_history(employee_id) WHERE valid_to IS NULL;
CREATE INDEX idx_emp_code_history_lookup ON employee_code_history(tenant_id, emp_code);
