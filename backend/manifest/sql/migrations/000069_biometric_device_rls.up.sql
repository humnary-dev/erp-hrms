-- tbl_biometric_device (migration 000046) was created after the bulk tenant-isolation sweep
-- (000020_rls_policies) and never got its own RLS policy added — a real cross-tenant read gap that
-- would otherwise be exposed the moment a list endpoint is added on top of it (see
-- todos/MOD-01/GlobalSearch_CoreShared_RecordLevel_Integration_backend_frontend.md). Retrofitting
-- it here, using the same per-table template later tables (e.g. attendance_setting, 000039) use.

ALTER TABLE tbl_biometric_device ENABLE ROW LEVEL SECURITY;
ALTER TABLE tbl_biometric_device FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tbl_biometric_device_tenant_isolation ON tbl_biometric_device;
CREATE POLICY tbl_biometric_device_tenant_isolation ON tbl_biometric_device
  FOR ALL
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant', true)::uuid);
