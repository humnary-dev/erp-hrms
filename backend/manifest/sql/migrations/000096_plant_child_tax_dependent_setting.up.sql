-- Migration 000096: Plant child tax-dependent maximum age (Cambodian PIT dependent allowance cutoff).
-- Plant-scoped, one current row per plant — simpler than effective-dated allowance tables because
-- this is a statutory eligibility threshold, not a monetary amount that payroll history must replay.

CREATE TABLE IF NOT EXISTS plant_child_tax_dependent_setting (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  plant_id   UUID        NOT NULL REFERENCES plants(id) ON DELETE CASCADE,
  tenant_id  UUID        NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  max_age    SMALLINT    NOT NULL DEFAULT 25 CHECK (max_age > 0 AND max_age <= 99),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by UUID        REFERENCES users(id),
  UNIQUE (plant_id)
);

CREATE INDEX IF NOT EXISTS idx_plant_child_tax_dependent_setting_tenant_id
  ON plant_child_tax_dependent_setting(tenant_id);

ALTER TABLE plant_child_tax_dependent_setting ENABLE ROW LEVEL SECURITY;
ALTER TABLE plant_child_tax_dependent_setting FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS plant_child_tax_dependent_setting_tenant_isolation ON plant_child_tax_dependent_setting;
CREATE POLICY plant_child_tax_dependent_setting_tenant_isolation ON plant_child_tax_dependent_setting
  FOR ALL
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant', true)::uuid);
