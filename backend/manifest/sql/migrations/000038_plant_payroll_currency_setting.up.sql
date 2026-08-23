-- Migration 000038: Plant Payroll Currency Setting (todos/Plant_Payroll_Currency_backend.md & db-blueprint/01-core-shared.md §PLANT_PAYROLL_CURRENCY_SETTING)
-- Effective-dated primary/secondary payroll currency + exchange rate, one row per plant per period.

CREATE TABLE IF NOT EXISTS plant_payroll_currency_setting (
  id                  UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  plant_id            UUID          NOT NULL REFERENCES plants(id) ON DELETE CASCADE,
  tenant_id           UUID          NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  primary_currency    CHAR(3)       NOT NULL,
  secondary_currency  CHAR(3)       NOT NULL,
  exchange_rate       NUMERIC(12,4) NOT NULL,
  valid_from          DATE          NOT NULL,
  valid_to            DATE,
  change_reason       VARCHAR(120),
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by          UUID          REFERENCES users(id),
  CONSTRAINT chk_plant_payroll_currency_setting_distinct_currencies CHECK (primary_currency <> secondary_currency)
);

CREATE INDEX IF NOT EXISTS idx_plant_payroll_currency_setting_tenant_id ON plant_payroll_currency_setting(tenant_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_plant_payroll_currency_setting_active_per_plant ON plant_payroll_currency_setting(plant_id) WHERE valid_to IS NULL;
CREATE INDEX IF NOT EXISTS idx_plant_payroll_currency_setting_plant_valid_from ON plant_payroll_currency_setting(plant_id, valid_from DESC);

ALTER TABLE plant_payroll_currency_setting ENABLE ROW LEVEL SECURITY;
ALTER TABLE plant_payroll_currency_setting FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS plant_payroll_currency_setting_tenant_isolation ON plant_payroll_currency_setting;
CREATE POLICY plant_payroll_currency_setting_tenant_isolation ON plant_payroll_currency_setting
  FOR ALL
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid);
