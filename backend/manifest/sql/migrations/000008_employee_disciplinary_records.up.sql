-- §3.7, plus backfilling the FK from employee_documents.disciplinary_record_id (000007) now that
-- this table exists.

CREATE TABLE employee_disciplinary_records (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id       UUID          NOT NULL REFERENCES employees(id),

  record_type       VARCHAR(20)   NOT NULL CHECK (record_type IN
                    ('VERBAL_WARNING','WRITTEN_WARNING','SHOW_CAUSE_NOTICE','SUSPENSION','TERMINATION_NOTICE')),
  severity          VARCHAR(10)   NOT NULL DEFAULT 'LOW' CHECK (severity IN ('LOW','MEDIUM','HIGH','CRITICAL')),
  reference_no      VARCHAR(40)   NOT NULL,   -- server-generated, e.g. SP/2026/ASM3/0044 (§5.7)

  incident_date     DATE          NOT NULL,
  violation_summary VARCHAR(200)  NOT NULL,
  description       TEXT,

  issued_by         UUID          NOT NULL REFERENCES users(id),
  issued_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),
  acknowledged_by_employee BOOLEAN NOT NULL DEFAULT FALSE,
  acknowledged_at   TIMESTAMPTZ,

  status            VARCHAR(20)   NOT NULL DEFAULT 'OPEN' CHECK (status IN
                    ('OPEN','UNDER_INVESTIGATION','CLOSED','APPEALED','RESCINDED')),
  resolution_notes  TEXT,
  resolved_by       UUID          REFERENCES users(id),
  resolved_at       TIMESTAMPTZ,

  expiry_date       DATE,         -- date after which this record no longer counts toward escalation
  tenant_id         UUID          NOT NULL REFERENCES tenants(id)
);

CREATE UNIQUE INDEX idx_discipline_refno   ON employee_disciplinary_records(tenant_id, reference_no);
CREATE INDEX idx_discipline_employee ON employee_disciplinary_records(employee_id, incident_date DESC);
CREATE INDEX idx_discipline_status   ON employee_disciplinary_records(status) WHERE status IN ('OPEN','UNDER_INVESTIGATION');

-- Forward reference from 000007: employee_documents.disciplinary_record_id -> employee_disciplinary_records.id
ALTER TABLE employee_documents
  ADD CONSTRAINT fk_documents_disciplinary_record
  FOREIGN KEY (disciplinary_record_id) REFERENCES employee_disciplinary_records(id);
