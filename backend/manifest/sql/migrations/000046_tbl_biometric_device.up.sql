-- Migration 000046: Create tbl_biometric_device table for biometric terminal hardware management

CREATE TABLE tbl_biometric_device (
  id          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID          NOT NULL REFERENCES tenants(id),
  plant_id    UUID          REFERENCES plants(id),
  name        VARCHAR(100)  NOT NULL,
  ip_address  VARCHAR(45)   NOT NULL,
  device_type VARCHAR(30)   NOT NULL DEFAULT 'FINGERPRINT_CARD',
  location    VARCHAR(100),
  status      VARCHAR(20)   NOT NULL DEFAULT 'ONLINE' CHECK (status IN ('ONLINE','OFFLINE','MAINTENANCE')),
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX idx_biometric_device_tenant ON tbl_biometric_device(tenant_id);
