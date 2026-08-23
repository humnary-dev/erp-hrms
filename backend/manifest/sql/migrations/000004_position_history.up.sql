-- Effective-dated position (and wage) history — §3.3. shift_id/grade_id/position_id are forward
-- references, FK constraints added once their target tables exist (000011/000015/000014).

CREATE TABLE position_history (
  id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id       UUID         NOT NULL REFERENCES employees(id),

  -- Effective dating (open-ended if valid_to IS NULL)
  valid_from        DATE         NOT NULL,
  valid_to          DATE,

  -- Position snapshot at this effective date
  plant_id          UUID         NOT NULL REFERENCES plants(id),
  department_id     UUID         NOT NULL REFERENCES departments(id),
  line_id           UUID         REFERENCES production_lines(id),
  shift_id          UUID,  -- FK to tbl_shift(id) added in 000011_tbl_shift.up.sql
  grade_id          UUID,  -- FK to tbl_grade(id) added in 000015_tbl_grade.up.sql
  position_id       UUID,  -- FK to tbl_position(id) added in 000014_tbl_position_skill_job_history.up.sql
  reports_to_id     UUID         REFERENCES employees(id),
  basic_wage_monthly DECIMAL(12,2),  -- full monthly basic wage effective for this row's span
  overtime_basic_wage_monthly DECIMAL(12,2),
  change_reason     VARCHAR(120) NOT NULL, -- PROMOTION / TRANSFER / RESTRUCTURE / PROBATION_CONFIRMED / WAGE_ADJUSTMENT

  -- Audit
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
  created_by        UUID         NOT NULL REFERENCES users(id),
  tenant_id         UUID         NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_poshistory_employee  ON position_history(employee_id, valid_from DESC);
CREATE INDEX idx_poshistory_effective ON position_history(valid_from, valid_to);
