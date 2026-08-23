-- §3.10 attendance shift policy, plus backfilling the shift_id FK constraints deferred from
-- 000002 (employees) and 000004 (position_history).

CREATE TABLE tbl_shift (
  id                                                  UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  name                                                VARCHAR(60)   NOT NULL,  -- e.g. "MS", "NS"
  working_day_per_month                               SMALLINT      NOT NULL,
  working_hour_per_day                                DECIMAL(4,2)  NOT NULL,
  total_limited_come_late_and_leave_early_per_month   SMALLINT      NOT NULL DEFAULT 0,
  weekend_holiday_alternate_shift_id                  UUID          REFERENCES tbl_shift(id),  -- self-referential
  off_day                                             SMALLINT      NOT NULL DEFAULT 0,  -- 0=Sunday..6=Saturday
  is_active                                           BOOLEAN       NOT NULL DEFAULT TRUE,
  tenant_id                                           UUID          NOT NULL REFERENCES tenants(id),
  created_at                                          TIMESTAMPTZ   NOT NULL DEFAULT now(),
  CHECK (off_day BETWEEN 0 AND 6)
);

CREATE INDEX idx_shift_tenant ON tbl_shift(tenant_id);

ALTER TABLE employees ADD CONSTRAINT fk_employees_shift FOREIGN KEY (shift_id) REFERENCES tbl_shift(id);
ALTER TABLE position_history ADD CONSTRAINT fk_poshistory_shift FOREIGN KEY (shift_id) REFERENCES tbl_shift(id);
