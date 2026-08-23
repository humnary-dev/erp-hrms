-- Phase 4 API contract: `POST /employees/bulk-import` returns a job ID, `GET
-- /employees/bulk-import/:jobId` polls it (§4.2). Not one of the original 32 tables — needed
-- because bulk import is explicitly async in the API contract, which means job state has to
-- outlive the request that started it.

CREATE TABLE bulk_import_jobs (
  id               UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        UUID          NOT NULL REFERENCES tenants(id),
  status           VARCHAR(20)   NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','PROCESSING','COMPLETED','FAILED')),
  file_name        VARCHAR(200)  NOT NULL,
  total_rows       INTEGER       NOT NULL DEFAULT 0,
  processed_rows   INTEGER       NOT NULL DEFAULT 0,
  success_count    INTEGER       NOT NULL DEFAULT 0,
  error_count      INTEGER       NOT NULL DEFAULT 0,
  error_report     JSONB,        -- [{row, field, message}, ...] — populated as rows are processed
  created_by       UUID          NOT NULL REFERENCES users(id),
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
  completed_at     TIMESTAMPTZ
);

CREATE INDEX idx_bulk_import_jobs_tenant ON bulk_import_jobs(tenant_id, created_at DESC);

ALTER TABLE bulk_import_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE bulk_import_jobs FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON bulk_import_jobs
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant', true)::uuid);
