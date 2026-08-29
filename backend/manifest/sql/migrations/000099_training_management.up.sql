-- Training Management: programmes, sessions, and participant enrollment.

CREATE TABLE tbl_training_programme (
  id          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID          NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name        VARCHAR(120)  NOT NULL,
  category    VARCHAR(60),
  is_active   BOOLEAN       NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX idx_training_programme_tenant ON tbl_training_programme(tenant_id) WHERE is_active;

CREATE TABLE tbl_training_session (
  id            UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     UUID          NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  programme_id  UUID          NOT NULL REFERENCES tbl_training_programme(id),
  session_date  DATE          NOT NULL,
  location      VARCHAR(200),
  trainer       VARCHAR(120),
  description   TEXT,
  status        VARCHAR(20)   NOT NULL DEFAULT 'SCHEDULED'
                CHECK (status IN ('SCHEDULED', 'COMPLETED', 'CANCELLED')),
  created_by    UUID          REFERENCES users(id),
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX idx_training_session_tenant_date ON tbl_training_session(tenant_id, session_date DESC);
CREATE INDEX idx_training_session_programme ON tbl_training_session(programme_id);

CREATE TABLE tbl_training_participant (
  id           UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    UUID          NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  session_id   UUID          NOT NULL REFERENCES tbl_training_session(id) ON DELETE CASCADE,
  employee_id  UUID          NOT NULL REFERENCES employees(id),
  status       VARCHAR(20)   NOT NULL DEFAULT 'ENROLLED'
               CHECK (status IN ('ENROLLED', 'COMPLETED', 'ABSENT', 'CANCELLED')),
  created_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
  UNIQUE (session_id, employee_id)
);

CREATE INDEX idx_training_participant_session ON tbl_training_participant(session_id);
CREATE INDEX idx_training_participant_employee ON tbl_training_participant(employee_id);

ALTER TABLE tbl_training_programme ENABLE ROW LEVEL SECURITY;
ALTER TABLE tbl_training_programme FORCE ROW LEVEL SECURITY;
ALTER TABLE tbl_training_session ENABLE ROW LEVEL SECURITY;
ALTER TABLE tbl_training_session FORCE ROW LEVEL SECURITY;
ALTER TABLE tbl_training_participant ENABLE ROW LEVEL SECURITY;
ALTER TABLE tbl_training_participant FORCE ROW LEVEL SECURITY;

CREATE POLICY tbl_training_programme_tenant_isolation ON tbl_training_programme
  FOR ALL
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant', true)::uuid);

CREATE POLICY tbl_training_session_tenant_isolation ON tbl_training_session
  FOR ALL
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant', true)::uuid);

CREATE POLICY tbl_training_participant_tenant_isolation ON tbl_training_participant
  FOR ALL
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant', true)::uuid);
