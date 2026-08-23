-- Migration 000039: Attendance Setting (todos/Plant_Settings_Policy_Groups_backend.md Phase 1 &
-- db-blueprint/05-time-attendance.md §ATTENDANCE_SETTING) — one row per tenant, tenant-wide
-- attendance policy toggles. RLS enabled in this same migration (unlike 000030, which needed a
-- separate 000034 backfill after shipping without it).

CREATE TABLE IF NOT EXISTS attendance_setting (
  tenant_id                                                       UUID          PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  flexible_shift                                                  BOOLEAN       NOT NULL DEFAULT FALSE,
  compliance_flag_normal_day                                      BOOLEAN       NOT NULL DEFAULT TRUE,
  compliance_flag_sunday                                          BOOLEAN       NOT NULL DEFAULT TRUE,
  compliance_flag_holiday                                         BOOLEAN       NOT NULL DEFAULT TRUE,
  employee_accommodations_can_calculate_overtime                  BOOLEAN       NOT NULL DEFAULT FALSE,
  second_day_becomes_first_if_month_starts_on_day_off_or_holiday  BOOLEAN       NOT NULL DEFAULT FALSE,
  auto_clear_attendance_log_after_download                        BOOLEAN       NOT NULL DEFAULT FALSE,
  allowance_employee_used_annual_leave_over_annual_leave_balance  BOOLEAN       NOT NULL DEFAULT FALSE,
  updated_at                                                      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_by                                                      UUID          REFERENCES users(id)
);

ALTER TABLE attendance_setting ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_setting FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS attendance_setting_tenant_isolation ON attendance_setting;
CREATE POLICY attendance_setting_tenant_isolation ON attendance_setting
  FOR ALL
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant', true)::uuid);
