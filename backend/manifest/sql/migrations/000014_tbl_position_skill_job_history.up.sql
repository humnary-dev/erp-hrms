-- §3.13 prior work experience master lists, plus backfilling position_history.position_id's FK
-- constraint deferred from 000004.

CREATE TABLE tbl_position (
  id          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(80)   NOT NULL,
  tenant_id   UUID          NOT NULL REFERENCES tenants(id)
);

CREATE TABLE tbl_skill (
  id          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(80)   NOT NULL,
  tenant_id   UUID          NOT NULL REFERENCES tenants(id)
);

CREATE TABLE tbl_employee_job_history (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id       UUID          NOT NULL REFERENCES employees(id),
  company_name      VARCHAR(120)  NOT NULL,
  employment_year   VARCHAR(20),                 -- e.g. "2018-2020"
  position_id       UUID          REFERENCES tbl_position(id),
  skill_id          UUID          REFERENCES tbl_skill(id),
  tenant_id         UUID          NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_job_history_employee ON tbl_employee_job_history(employee_id);

ALTER TABLE position_history ADD CONSTRAINT fk_poshistory_position FOREIGN KEY (position_id) REFERENCES tbl_position(id);
