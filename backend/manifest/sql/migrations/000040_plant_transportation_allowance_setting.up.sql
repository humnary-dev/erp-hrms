-- Migration 000040: Plant Transportation Allowance Setting
-- (todos/Plant_Settings_Policy_Groups_backend.md Phase 2) — net-new table, no blueprint precedent.
-- db-blueprint/02-setting.md deliberately left TRANSPORTATION_ALLOWANCE as an arbitrary-JS
-- TBL_PAYMENT_SETTING catalog entry ("too irregular for a condition/threshold table"); this table
-- reverses that call for the one concrete rule requested: a full/half monthly amount gated on
-- normal_working_day vs. a configurable threshold, plus a fixed-full amount for tenured employees.
-- Effective-dated, plant-scoped — same close-current/open-new pattern as
-- plant_payroll_currency_setting (migration 000038), since transportation cost is plant-specific
-- (commute distance/routes differ by factory location) unlike the tenant-wide settings in 000030.
--
-- Open item, deliberately NOT modeled here (see backend task doc Phase 2): what makes an employee
-- "new" vs. "old" isn't defined anywhere yet (tenure in months? probation status? a hire-date
-- cutoff?). This table stores only the amount and the working-day threshold; the new/old employee
-- split is calc-time logic to be resolved before MOD-04 (payroll engine, not built yet) consumes
-- this table — no column here should be invented to guess at it.

CREATE TABLE IF NOT EXISTS plant_transportation_allowance_setting (
  id                             UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  plant_id                       UUID          NOT NULL REFERENCES plants(id) ON DELETE CASCADE,
  tenant_id                      UUID          NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  transportation_amount          NUMERIC(10,2) NOT NULL,
  normal_working_day_threshold   SMALLINT      NOT NULL DEFAULT 13,
  valid_from                     DATE          NOT NULL,
  valid_to                       DATE,
  change_reason                  VARCHAR(120),
  created_at                     TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by                     UUID          REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_plant_transportation_allowance_setting_tenant_id ON plant_transportation_allowance_setting(tenant_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_plant_transportation_allowance_setting_active_per_plant ON plant_transportation_allowance_setting(plant_id) WHERE valid_to IS NULL;
CREATE INDEX IF NOT EXISTS idx_plant_transportation_allowance_setting_plant_valid_from ON plant_transportation_allowance_setting(plant_id, valid_from DESC);

ALTER TABLE plant_transportation_allowance_setting ENABLE ROW LEVEL SECURITY;
ALTER TABLE plant_transportation_allowance_setting FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS plant_transportation_allowance_setting_tenant_isolation ON plant_transportation_allowance_setting;
CREATE POLICY plant_transportation_allowance_setting_tenant_isolation ON plant_transportation_allowance_setting
  FOR ALL
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant', true)::uuid);
