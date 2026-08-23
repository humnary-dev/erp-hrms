-- Phase 4 API contract: `GET /employees/duplicates` (unresolved duplicate detection queue),
-- `POST /employees/duplicates/:id/resolve` (§4.2). Phase 3's CheckDuplicate (duplicate.go) runs
-- synchronously at create time; a *soft* (mobile_primary) match that HR acknowledges and proceeds
-- past still needs to land somewhere for later review — that's this table. Hard (national_id)
-- matches never reach here since they're blocked outright at create time, never persisted as a
-- create.

CREATE TABLE duplicate_queue (
  id                  UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           UUID          NOT NULL REFERENCES tenants(id),
  new_employee_id     UUID          NOT NULL REFERENCES employees(id),
  matched_employee_id UUID          NOT NULL REFERENCES employees(id),
  match_type          VARCHAR(20)   NOT NULL DEFAULT 'MOBILE_SOFT_MATCH' CHECK (match_type IN ('MOBILE_SOFT_MATCH')),
  status              VARCHAR(20)   NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','MERGED','DISMISSED')),
  acknowledged_by     UUID          NOT NULL REFERENCES users(id), -- who checked the "may be a duplicate" box at create time
  resolved_by         UUID          REFERENCES users(id),
  resolved_at         TIMESTAMPTZ,
  resolution_notes    TEXT,
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX idx_duplicate_queue_tenant_status ON duplicate_queue(tenant_id, status);

ALTER TABLE duplicate_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE duplicate_queue FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON duplicate_queue
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant', true)::uuid);
