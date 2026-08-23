-- Core-Shared Master "Locations & Facilities" — a physical site/campus/SEZ zone, distinct from
-- `plants` (a specific factory building): one location can host multiple plants (e.g. "Phnom Penh
-- SEZ" containing both PP1 and PP2). Standalone for now, no FK from plants yet — see
-- todos/MOD-01/GlobalSearch_CoreShared_RecordLevel_Integration_backend_frontend.md for the open
-- question on whether/how to link the two.

CREATE TABLE tbl_location (
  id          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID          NOT NULL REFERENCES tenants(id),
  name        VARCHAR(150)  NOT NULL,
  city        VARCHAR(100),
  country     VARCHAR(100),
  address     TEXT,
  latitude    DECIMAL(9,6),
  longitude   DECIMAL(9,6),
  is_active   BOOLEAN       NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX idx_location_tenant ON tbl_location(tenant_id);

ALTER TABLE tbl_location ENABLE ROW LEVEL SECURITY;
ALTER TABLE tbl_location FORCE ROW LEVEL SECURITY;

CREATE POLICY tbl_location_tenant_isolation ON tbl_location
  FOR ALL
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant', true)::uuid);
