-- §3.18. Time-bound protected-status accommodations MOD-03 attendance calc must honor.

CREATE TABLE employee_work_accommodations (
  id                    UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id           UUID          NOT NULL REFERENCES employees(id),
  accommodation_type    VARCHAR(20)   NOT NULL CHECK (accommodation_type IN ('PREGNANCY','DISABILITY','POST_MATERNITY')),
  early_leave_minutes   SMALLINT      NOT NULL,  -- excused early-clock-out minutes before EARLY_DEPART counts
  effective_from        DATE          NOT NULL,
  effective_to          DATE,          -- nullable: NULL for DISABILITY; required for PREGNANCY/POST_MATERNITY
  supporting_doc_id     UUID          REFERENCES employee_documents(id),  -- medical certificate
  status                VARCHAR(20)   NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','EXPIRED','REVOKED')),
  approved_by           UUID          REFERENCES users(id),  -- HR sign-off
  approved_at           TIMESTAMPTZ,
  notes                 TEXT,
  created_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  tenant_id             UUID          NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_accommodation_employee_status ON employee_work_accommodations(employee_id, status);
CREATE UNIQUE INDEX idx_accommodation_active ON employee_work_accommodations(employee_id, accommodation_type) WHERE status = 'ACTIVE';
