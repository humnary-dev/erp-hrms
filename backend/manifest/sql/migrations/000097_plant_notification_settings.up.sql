-- Migration 000097: Plant-scoped notification timing + role routing, plus dedup log for
-- scheduled "N days before" dispatches. Separate from tenant-wide notification_rule_setting.

CREATE TABLE IF NOT EXISTS plant_notification_timing (
  id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         UUID         NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  plant_id          UUID         NOT NULL REFERENCES plants(id) ON DELETE CASCADE,
  notification_type VARCHAR(60)  NOT NULL,
  timing_mode       VARCHAR(20)  NOT NULL CHECK (timing_mode IN ('IMMEDIATE', 'DAYS_BEFORE')),
  days_before       SMALLINT,
  updated_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_by        UUID         REFERENCES users(id),
  UNIQUE (plant_id, notification_type),
  CHECK (
    (timing_mode = 'IMMEDIATE' AND days_before IS NULL)
    OR (timing_mode = 'DAYS_BEFORE' AND days_before IS NOT NULL AND days_before BETWEEN 1 AND 365)
  )
);

CREATE INDEX IF NOT EXISTS idx_plant_notification_timing_tenant
  ON plant_notification_timing(tenant_id);

CREATE TABLE IF NOT EXISTS plant_notification_rule_setting (
  id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         UUID         NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  plant_id          UUID         NOT NULL REFERENCES plants(id) ON DELETE CASCADE,
  notification_type VARCHAR(60)  NOT NULL,
  role              VARCHAR(30)  NOT NULL,
  is_active         BOOLEAN      NOT NULL DEFAULT TRUE,
  updated_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_by        UUID         REFERENCES users(id),
  UNIQUE (plant_id, notification_type, role)
);

CREATE INDEX IF NOT EXISTS idx_plant_notification_rule_tenant_type
  ON plant_notification_rule_setting(tenant_id, notification_type) WHERE is_active;

CREATE TABLE IF NOT EXISTS plant_notification_dedup (
  id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         UUID         NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  plant_id          UUID         NOT NULL REFERENCES plants(id) ON DELETE CASCADE,
  notification_type VARCHAR(60)  NOT NULL,
  source_type       VARCHAR(30)  NOT NULL,
  source_id         UUID         NOT NULL,
  days_before       SMALLINT     NOT NULL,
  notified_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
  UNIQUE (source_type, source_id, notification_type, days_before)
);

CREATE INDEX IF NOT EXISTS idx_plant_notification_dedup_tenant
  ON plant_notification_dedup(tenant_id);

ALTER TABLE plant_notification_timing ENABLE ROW LEVEL SECURITY;
ALTER TABLE plant_notification_timing FORCE ROW LEVEL SECURITY;
ALTER TABLE plant_notification_rule_setting ENABLE ROW LEVEL SECURITY;
ALTER TABLE plant_notification_rule_setting FORCE ROW LEVEL SECURITY;
ALTER TABLE plant_notification_dedup ENABLE ROW LEVEL SECURITY;
ALTER TABLE plant_notification_dedup FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS plant_notification_timing_tenant_isolation ON plant_notification_timing;
CREATE POLICY plant_notification_timing_tenant_isolation ON plant_notification_timing
  FOR ALL
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant', true)::uuid);

DROP POLICY IF EXISTS plant_notification_rule_setting_tenant_isolation ON plant_notification_rule_setting;
CREATE POLICY plant_notification_rule_setting_tenant_isolation ON plant_notification_rule_setting
  FOR ALL
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant', true)::uuid);

DROP POLICY IF EXISTS plant_notification_dedup_tenant_isolation ON plant_notification_dedup;
CREATE POLICY plant_notification_dedup_tenant_isolation ON plant_notification_dedup
  FOR ALL
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant', true)::uuid);
