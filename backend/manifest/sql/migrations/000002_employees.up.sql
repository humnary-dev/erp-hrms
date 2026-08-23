-- Anchor table: employees, plus the two tables it needs that were referenced-but-undefined in the
-- source docs (docs/DECISIONS.md §1, §2) — tbl_employment_contract and tbl_nationality.

-- Replaces the old employee_type enum. Tenant-scoped master table, same shape as the sibling
-- master tables (tbl_grade, tbl_position): a tenant customizes its own contract types.
CREATE TABLE tbl_employment_contract (
  id                          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                   UUID          NOT NULL REFERENCES tenants(id),
  code                        VARCHAR(30)   NOT NULL,  -- e.g. PERMANENT, PROBATION, FDC, TEMP, APPRENTICE, AGENCY
  name                        VARCHAR(80)   NOT NULL,
  default_duration_months     SMALLINT,                -- null = indefinite (e.g. PERMANENT)
  default_basic_wage_monthly  DECIMAL(12,2),            -- consumed by profile_setting's auto-promote-wage toggle
  is_active                   BOOLEAN       NOT NULL DEFAULT TRUE,
  display_order               SMALLINT,
  created_at                  TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at                  TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_by                  UUID          REFERENCES users(id)
);

CREATE UNIQUE INDEX idx_employment_contract_code ON tbl_employment_contract(tenant_id, code);

-- Global reference list (ISO 3166-1), deliberately NOT tenant-scoped — see docs/DECISIONS.md §2.
CREATE TABLE tbl_nationality (
  id        UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  name      VARCHAR(80)   NOT NULL UNIQUE,
  iso_code  CHAR(2)       UNIQUE
);

CREATE TABLE employees (
  -- Identity
  id                    UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  emp_code              VARCHAR(30)   NOT NULL,  -- rendered per employee_code_config; unique per tenant, not globally
  emp_code_seq_no       INTEGER       NOT NULL,  -- numeric portion embedded in emp_code
  badge_no              VARCHAR(8)    NOT NULL UNIQUE,
  national_id           VARCHAR(20)   NOT NULL,         -- encrypted at rest (AES-256, Phase 2)
  national_id_hash      VARCHAR(64)   NOT NULL UNIQUE,   -- SHA-256 for duplicate detection

  -- Personal
  full_name             VARCHAR(120)  NOT NULL,
  preferred_name        VARCHAR(60),
  date_of_birth         DATE          NOT NULL,
  gender                VARCHAR(20),
  blood_type            VARCHAR(5),
  photo_url             TEXT,                           -- encrypted S3/blob reference

  -- Contact
  mobile_primary            VARCHAR(20)  NOT NULL,
  mobile_secondary          VARCHAR(20),
  emergency_contact_name    VARCHAR(80),
  emergency_contact_mobile  VARCHAR(20),
  address_line1             VARCHAR(120),
  address_line2             VARCHAR(80),
  city                      VARCHAR(60),
  state                     VARCHAR(60),
  postal_code               VARCHAR(10),

  -- Employment
  employment_contract_id UUID          REFERENCES tbl_employment_contract(id),  -- replaces old employee_type enum
  basic_wage_monthly     DECIMAL(12,2),  -- denormalized current value; source of truth is position_history
  overtime_basic_wage_monthly DECIMAL(12,2),
  join_date              DATE          NOT NULL,
  probation_end_date     DATE,
  employee_status        VARCHAR(20)   NOT NULL DEFAULT 'ACTIVE' CHECK (employee_status IN ('ACTIVE','PROBATION','SUSPENDED','TERMINATED')),
  labor_book_no          VARCHAR(30),
  pay_frequency           VARCHAR(10)  NOT NULL DEFAULT 'MONTHLY' CHECK (pay_frequency IN ('MONTHLY','WEEKLY','BIWEEKLY')),
  currency                CHAR(3)      NOT NULL DEFAULT 'USD',
  nationality_id          UUID         REFERENCES tbl_nationality(id),

  -- Current assignment (denormalized for read speed — source of truth is position_history)
  plant_id               UUID          REFERENCES plants(id),
  department_id          UUID          REFERENCES departments(id),
  line_id                UUID          REFERENCES production_lines(id),
  shift_id                UUID,  -- FK to tbl_shift(id) added in 000011_tbl_shift.up.sql (forward reference)
  grade_id                UUID,  -- FK to tbl_grade(id) added in 000015_tbl_grade.up.sql (forward reference)
  reports_to_id           UUID          REFERENCES employees(id),
  hazardous_duty_flag     BOOLEAN       NOT NULL DEFAULT FALSE,

  -- Biometric
  biometric_enrolled     BOOLEAN       NOT NULL DEFAULT FALSE,
  biometric_enrolled_at  TIMESTAMPTZ,
  biometric_method       VARCHAR(20),  -- FINGERPRINT, FACE, RFID, PIN — templates live outside this DB

  -- Audit
  created_at             TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by             UUID          NOT NULL REFERENCES users(id),
  updated_at             TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_by             UUID          NOT NULL REFERENCES users(id),
  tenant_id              UUID          NOT NULL REFERENCES tenants(id),

  -- Soft delete / archive
  is_archived            BOOLEAN       NOT NULL DEFAULT FALSE,
  archived_at            TIMESTAMPTZ,
  archived_by            UUID          REFERENCES users(id)
);

CREATE UNIQUE INDEX idx_employees_emp_code_tenant ON employees(tenant_id, emp_code);
CREATE INDEX idx_employees_badge_no    ON employees(badge_no);
CREATE INDEX idx_employees_plant_dept  ON employees(plant_id, department_id);
CREATE INDEX idx_employees_status      ON employees(employee_status) WHERE is_archived = FALSE;
CREATE INDEX idx_employees_tenant      ON employees(tenant_id);
CREATE INDEX idx_employees_nat_id_hash ON employees(national_id_hash);

-- Forward reference from 000001: users.employee_id -> employees.id
ALTER TABLE users ADD CONSTRAINT fk_users_employee FOREIGN KEY (employee_id) REFERENCES employees(id);
