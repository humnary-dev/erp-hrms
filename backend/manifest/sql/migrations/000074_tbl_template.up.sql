-- Document Template System (todos/Document_Template_System_backend_frontend.md) — Core-Shared
-- Master "Templates": tenant-owned .doc/.odt files (probation/FDC/UDC contract, termination
-- letter, more later) convertible to PDF on demand. `type` is a coarse category rather than one
-- flat enum spanning both domains — contract-kind templates FK into tbl_employment_contract
-- (tenant-customizable master table, not a fixed enum, per docs/DECISIONS.md §3's "join to get
-- code/name, don't duplicate the literal string" convention); termination-letter templates use
-- termination_type, mirroring tbl_termination's own CHECK enum exactly (000010/000067) since that
-- one genuinely is a fixed enum.
--
-- `path` stores an S3 object key (tenants/{tenantId}/templates/{uuid}-{filename}), never a raw
-- filesystem path — same convention as employee_documents.file_url (utility/storage/s3.go).
-- `is_current` is the same supersede-not-delete pattern documents_service.go's Upload() already
-- uses for doc_type renewal: an admin override or a tenant's own re-upload marks the prior row
-- false rather than deleting it, so history/audit isn't lost.
CREATE TABLE tbl_template (
  id                     UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              UUID          NOT NULL REFERENCES tenants(id),
  name                   VARCHAR(120)  NOT NULL,
  other_name             VARCHAR(120),  -- Khmer/Chinese alias — same convention as tbl_grade/tbl_position/etc.
  type                   VARCHAR(20)   NOT NULL CHECK (type IN ('CONTRACT', 'TERMINATION_LETTER')),
  employment_contract_id UUID          REFERENCES tbl_employment_contract(id),  -- set when type = CONTRACT
  termination_type       VARCHAR(20)   CHECK (termination_type IN ('RESIGNED', 'TERMINATED', 'ABANDONMENT', 'REDUNDANT')),  -- set when type = TERMINATION_LETTER
  path                   TEXT          NOT NULL,       -- original .doc/.odt object key
  pdf_path               TEXT,                          -- converted-at-upload-time PDF object key (utility/pdfconvert); NULL until conversion succeeds
  mime_type              VARCHAR(120),
  is_current             BOOLEAN       NOT NULL DEFAULT TRUE,
  overridden_by_admin     BOOLEAN       NOT NULL DEFAULT FALSE,  -- true when the current row was uploaded via the admin-override path, not by the tenant itself
  uploaded_by            UUID          NOT NULL REFERENCES users(id),
  uploaded_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at             TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX idx_tbl_template_tenant ON tbl_template(tenant_id);
CREATE INDEX idx_tbl_template_type_current ON tbl_template(tenant_id, type, is_current);

ALTER TABLE tbl_template ENABLE ROW LEVEL SECURITY;
ALTER TABLE tbl_template FORCE ROW LEVEL SECURITY;

CREATE POLICY tbl_template_tenant_isolation ON tbl_template
  FOR ALL
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant', true)::uuid);
