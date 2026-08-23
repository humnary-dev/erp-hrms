-- Migration 000031: Plant Registration (todos/Plant_Registration_backend.md & db-blueprint/01-core-shared.md §PLANT_REGISTRATION)
-- Legal and statutory company registration profile per plant site.

CREATE TABLE IF NOT EXISTS plant_registration (
  id                      UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  plant_id                UUID          NOT NULL UNIQUE REFERENCES plants(id) ON DELETE CASCADE,
  tenant_id               UUID          NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  legal_name              VARCHAR(160)  NOT NULL,
  name_khmer              VARCHAR(160),
  name_chinese            VARCHAR(160),
  address                 TEXT,
  address_khmer           TEXT,
  logo                    TEXT,
  tin                     VARCHAR(30),
  registration_no         VARCHAR(30),
  enterprise_nature       VARCHAR(120),
  owner_name              VARCHAR(120),
  owner_nationality_id    UUID          REFERENCES tbl_nationality(id),
  owner_sex               VARCHAR(20),
  general_manager_name    VARCHAR(120),
  factory_manager_name    VARCHAR(120),
  accountant_name         VARCHAR(120),
  hr_manager_name         VARCHAR(120),
  book_keeper_name        VARCHAR(120),
  created_at              TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at              TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by              UUID          REFERENCES users(id),
  updated_by              UUID          REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_plant_registration_tenant_id ON plant_registration(tenant_id);

ALTER TABLE plant_registration ENABLE ROW LEVEL SECURITY;
ALTER TABLE plant_registration FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS plant_registration_tenant_isolation ON plant_registration;
CREATE POLICY plant_registration_tenant_isolation ON plant_registration
  FOR ALL
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid);
