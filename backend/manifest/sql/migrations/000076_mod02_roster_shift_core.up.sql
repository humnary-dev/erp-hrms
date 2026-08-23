-- Migration: 000076_mod02_roster_shift_core.up.sql
-- Module: MOD-02 Roster & Shift Management Core Schema

CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- 1. Table: shift_types
CREATE TABLE IF NOT EXISTS shift_types (
  id                        UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  shift_id                  UUID          NOT NULL REFERENCES tbl_shift(id),
  code                      VARCHAR(10)   NOT NULL,
  name                      VARCHAR(60)   NOT NULL,
  other_name                VARCHAR(100),
  day_of_week               SMALLINT      CHECK (day_of_week BETWEEN 0 AND 6),
  start_time                TIME,
  end_time                  TIME,
  night_shift_start         TIME,
  overtime_1_5x_start       TIME,
  overtime_2x_start         TIME,
  late_grace_minutes        SMALLINT      NOT NULL DEFAULT 0,
  early_leave_grace_minutes SMALLINT      NOT NULL DEFAULT 0,
  shift_premium             NUMERIC(10,2) NOT NULL DEFAULT 0,
  is_ot_eligible            BOOLEAN       NOT NULL DEFAULT FALSE,
  color_hex                 VARCHAR(7)    NOT NULL DEFAULT '#94A3B8',
  is_active                 BOOLEAN       NOT NULL DEFAULT TRUE,
  tenant_id                 UUID          NOT NULL REFERENCES tenants(id),
  created_at                TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX idx_shift_types_tenant ON shift_types(tenant_id);
CREATE INDEX idx_shift_types_shift ON shift_types(shift_id);
CREATE INDEX idx_shift_types_tenant_code ON shift_types(tenant_id, code);

ALTER TABLE shift_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE shift_types FORCE ROW LEVEL SECURITY;

CREATE POLICY shift_types_tenant_isolation ON shift_types
  FOR ALL
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant', true)::uuid);


-- 2. Table: roster_entries
CREATE TABLE IF NOT EXISTS roster_entries (
  id               UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id      UUID         NOT NULL REFERENCES employees(id),
  shift_date       DATE         NOT NULL,
  shift_type_id    UUID         NOT NULL REFERENCES shift_types(id),
  ot_hours         NUMERIC(4,2),
  ot_authorized_by UUID         REFERENCES users(id),
  ot_authorized_at TIMESTAMPTZ,
  ot_reason        TEXT,
  status           VARCHAR(20)  NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','PUBLISHED','LOCKED')),
  published_at     TIMESTAMPTZ,
  published_by     UUID         REFERENCES users(id),
  created_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
  created_by       UUID         NOT NULL REFERENCES users(id),
  updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_by       UUID         NOT NULL REFERENCES users(id),
  tenant_id        UUID         NOT NULL REFERENCES tenants(id),
  CONSTRAINT unique_employee_shift UNIQUE (employee_id, shift_date, shift_type_id)
);

CREATE INDEX idx_roster_employee_date ON roster_entries(employee_id, shift_date);
CREATE INDEX idx_roster_date_dept     ON roster_entries(shift_date, tenant_id);
CREATE INDEX idx_roster_status        ON roster_entries(status, shift_date);
CREATE INDEX idx_roster_tenant        ON roster_entries(tenant_id);

ALTER TABLE roster_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE roster_entries FORCE ROW LEVEL SECURITY;

CREATE POLICY roster_entries_tenant_isolation ON roster_entries
  FOR ALL
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant', true)::uuid);


-- 3. Table: shift_swap_requests
CREATE TABLE IF NOT EXISTS shift_swap_requests (
  id                 UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id       UUID         NOT NULL REFERENCES employees(id),
  target_id          UUID         REFERENCES employees(id),
  requester_date     DATE         NOT NULL,
  target_date        DATE         NOT NULL,
  requester_shift_id UUID         NOT NULL REFERENCES shift_types(id),
  target_shift_id    UUID         NOT NULL REFERENCES shift_types(id),
  reason             TEXT,
  status             VARCHAR(20)  NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','ACCEPTED','REJECTED','CANCELLED','APPROVED')),
  approved_by        UUID         REFERENCES users(id),
  approved_at        TIMESTAMPTZ,
  rejection_reason   TEXT,
  created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
  tenant_id          UUID         NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_swap_requester ON shift_swap_requests(requester_id, status);
CREATE INDEX idx_swap_target    ON shift_swap_requests(target_id, status);
CREATE INDEX idx_swap_tenant    ON shift_swap_requests(tenant_id);

ALTER TABLE shift_swap_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE shift_swap_requests FORCE ROW LEVEL SECURITY;

CREATE POLICY shift_swap_requests_tenant_isolation ON shift_swap_requests
  FOR ALL
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant', true)::uuid);


-- 4. Table: holiday_calendar
CREATE TABLE IF NOT EXISTS holiday_calendar (
  id             UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  holiday_from   DATE         NOT NULL,
  holiday_to     DATE         NOT NULL,
  name           VARCHAR(100) NOT NULL,
  other_name     VARCHAR(100),
  holiday_type   VARCHAR(20)  NOT NULL CHECK (holiday_type IN ('NATIONAL','COMPANY','OPTIONAL')),
  applies_to_all BOOLEAN      NOT NULL DEFAULT TRUE,
  plant_ids      UUID[],
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
  tenant_id      UUID         NOT NULL REFERENCES tenants(id),
  CHECK (holiday_to >= holiday_from),
  CONSTRAINT exclude_overlapping_holidays EXCLUDE USING gist (
    tenant_id WITH =,
    daterange(holiday_from, holiday_to, '[]') WITH &&
  )
);

CREATE INDEX idx_holiday_calendar_tenant ON holiday_calendar(tenant_id);

ALTER TABLE holiday_calendar ENABLE ROW LEVEL SECURITY;
ALTER TABLE holiday_calendar FORCE ROW LEVEL SECURITY;

CREATE POLICY holiday_calendar_tenant_isolation ON holiday_calendar
  FOR ALL
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant', true)::uuid);


-- 5. Table: holiday_swaps
CREATE TABLE IF NOT EXISTS holiday_swaps (
  id               UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  swap_type        VARCHAR(20)  NOT NULL CHECK (swap_type IN ('HOLIDAY','WEEKLY_OFF')),
  original_date    DATE         NOT NULL,
  holiday_id       UUID         REFERENCES holiday_calendar(id),
  swapped_date     DATE         NOT NULL,
  scope            VARCHAR(20)  NOT NULL CHECK (scope IN ('PLANT','EMPLOYEE')),
  plant_id         UUID         REFERENCES plants(id),
  employee_id      UUID         REFERENCES employees(id),
  reason           TEXT,
  status           VARCHAR(20)  NOT NULL DEFAULT 'PENDING' CHECK (status IN ('DRAFT','PENDING','APPROVED','REJECTED','CANCELLED')),
  approved_by      UUID         REFERENCES users(id),
  approved_at      TIMESTAMPTZ,
  rejection_reason TEXT,
  created_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
  created_by       UUID         NOT NULL REFERENCES users(id),
  tenant_id        UUID         NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_holiday_swaps_plant    ON holiday_swaps(original_date, plant_id);
CREATE INDEX idx_holiday_swaps_employee ON holiday_swaps(original_date, employee_id);
CREATE INDEX idx_holiday_swaps_swapped  ON holiday_swaps(swapped_date);
CREATE INDEX idx_holiday_swaps_tenant   ON holiday_swaps(tenant_id);

ALTER TABLE holiday_swaps ENABLE ROW LEVEL SECURITY;
ALTER TABLE holiday_swaps FORCE ROW LEVEL SECURITY;

CREATE POLICY holiday_swaps_tenant_isolation ON holiday_swaps
  FOR ALL
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant', true)::uuid);


-- 6. Materialized View: ot_usage_summary
CREATE MATERIALIZED VIEW IF NOT EXISTS ot_usage_summary AS
SELECT
  tenant_id,
  employee_id,
  date_trunc('week', shift_date)  AS week_start,
  date_trunc('month', shift_date) AS month_start,
  SUM(ot_hours)                   AS weekly_ot_hours,
  COUNT(*)                        AS ot_days
FROM roster_entries
WHERE shift_type_id IN (SELECT id FROM shift_types WHERE is_ot_eligible = TRUE)
  AND status != 'DRAFT'
GROUP BY tenant_id, employee_id, date_trunc('week', shift_date), date_trunc('month', shift_date);

CREATE UNIQUE INDEX IF NOT EXISTS idx_ot_usage_summary_unique ON ot_usage_summary (tenant_id, employee_id, week_start, month_start);
