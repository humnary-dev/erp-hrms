-- §3.14, plus backfilling the grade_id FK constraints deferred from 000002 (employees) and
-- 000004 (position_history).

CREATE TABLE tbl_grade (
  id            UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  name          VARCHAR(20)   NOT NULL,  -- e.g. "L3"
  other_name    VARCHAR(80),             -- e.g. "Senior Technician"
  point         SMALLINT,                -- ranking/weight, used to compare grades (promotion/demotion)
  tenant_id     UUID          NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_grade_tenant ON tbl_grade(tenant_id);

ALTER TABLE employees ADD CONSTRAINT fk_employees_grade FOREIGN KEY (grade_id) REFERENCES tbl_grade(id);
ALTER TABLE position_history ADD CONSTRAINT fk_poshistory_grade FOREIGN KEY (grade_id) REFERENCES tbl_grade(id);
