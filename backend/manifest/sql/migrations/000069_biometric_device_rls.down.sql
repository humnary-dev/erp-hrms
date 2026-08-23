DROP POLICY IF EXISTS tbl_biometric_device_tenant_isolation ON tbl_biometric_device;
ALTER TABLE tbl_biometric_device NO FORCE ROW LEVEL SECURITY;
ALTER TABLE tbl_biometric_device DISABLE ROW LEVEL SECURITY;
