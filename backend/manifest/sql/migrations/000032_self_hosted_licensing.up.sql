-- Migration 000032: Self-Hosted Licensing & Phone-Home State
-- Local caching table for license check-in status and grace period degradation.

CREATE TABLE IF NOT EXISTS license_state (
  id                  UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           UUID          NOT NULL UNIQUE REFERENCES tenants(id) ON DELETE CASCADE,
  hosting_mode        VARCHAR(30)   NOT NULL DEFAULT 'PLATFORM_MANAGED',
  license_status      VARCHAR(30)   NOT NULL DEFAULT 'ACTIVE',
  employee_limit      INTEGER       NOT NULL DEFAULT 1000,
  last_checkin_at     TIMESTAMPTZ,
  next_checkin_due    TIMESTAMPTZ,
  grace_period_hours  INTEGER       NOT NULL DEFAULT 72,
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_license_state_tenant ON license_state(tenant_id);

ALTER TABLE license_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE license_state FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS license_state_tenant_isolation ON license_state;
CREATE POLICY license_state_tenant_isolation ON license_state
  FOR ALL
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid);
