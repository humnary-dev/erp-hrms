-- Extension setup + core-shared bootstrap tables (tenants, users, plants, departments,
-- production_lines, cost_centers) from db-blueprint/01-core-shared.md. Owned here as a placeholder
-- per docs/DECISIONS.md §5 — flag for a split into a shared/platform migration set once a second
-- module ships its own migrations.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Local, minimal mirror of the Control Plane's tenants row (infra/INFRA-01_SaaS_MultiTenant_Architecture.md
-- §2.1) — just enough for in-app FKs and RLS (docs/MULTI_TENANCY.md). Billing/provisioning fields
-- live only in the Control Plane DB, never here.
CREATE TABLE tenants (
  id            UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  slug          VARCHAR(40)   NOT NULL UNIQUE,
  company_name  VARCHAR(120)  NOT NULL,
  plan          VARCHAR(20)   NOT NULL DEFAULT 'TRIAL' CHECK (plan IN ('TRIAL','STARTER','PROFESSIONAL','ENTERPRISE')),
  is_active     BOOLEAN       NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- System/login accounts — the actor behind every created_by/approved_by/resolved_by/issued_by
-- column across all modules. Distinct from employees: a users row is a login identity with a role;
-- an employees row is a person on the shop floor. employee_id links an EMPLOYEE/SUPERVISOR-role
-- user back to their employee record. The employee_id FK constraint is added in
-- 000002_employees.up.sql once employees exists (forward reference).
CREATE TABLE users (
  id            UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     UUID          NOT NULL REFERENCES tenants(id),
  email         VARCHAR(120)  NOT NULL,
  full_name     VARCHAR(120)  NOT NULL,
  role          VARCHAR(30)   NOT NULL CHECK (role IN
                ('HR_ADMIN','HR_OFFICER','SUPERVISOR','PAYROLL_MANAGER','PLANT_MANAGER',
                 'HSE_OFFICER','FINANCE_DIRECTOR','CEO','SYSTEM_ADMIN','EMPLOYEE')),
  employee_id   UUID,
  is_active     BOOLEAN       NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  mfa_enabled   BOOLEAN       NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_users_tenant_email ON users(tenant_id, email);
CREATE INDEX idx_users_tenant ON users(tenant_id);

CREATE TABLE plants (
  id          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID          NOT NULL REFERENCES tenants(id),
  code        VARCHAR(10)   NOT NULL,
  name        VARCHAR(80)   NOT NULL,
  address     TEXT,
  timezone    VARCHAR(40)   NOT NULL DEFAULT 'UTC',  -- IANA tz; shift boundary math (MOD-02) depends on this
  is_active   BOOLEAN       NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_plants_tenant_code ON plants(tenant_id, code);

CREATE TABLE departments (
  id                    UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             UUID          NOT NULL REFERENCES tenants(id),
  plant_id              UUID          NOT NULL REFERENCES plants(id),
  parent_department_id  UUID          REFERENCES departments(id),  -- self-referencing tree, Org Structure §1.1
  code                  VARCHAR(10)   NOT NULL,
  name                  VARCHAR(80)   NOT NULL,
  authorized_headcount  INTEGER,  -- baseline for "Headcount vs. Authorized" (§4.2 org endpoints)
  is_active             BOOLEAN       NOT NULL DEFAULT TRUE
);

CREATE UNIQUE INDEX idx_departments_tenant_code ON departments(tenant_id, code);
CREATE INDEX idx_departments_plant ON departments(plant_id);
CREATE INDEX idx_departments_parent ON departments(parent_department_id);

CREATE TABLE production_lines (
  id             UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      UUID          NOT NULL REFERENCES tenants(id),
  plant_id       UUID          NOT NULL REFERENCES plants(id),
  department_id  UUID          NOT NULL REFERENCES departments(id),
  code           VARCHAR(10)   NOT NULL,  -- also usable as the line-scoped emp_code prefix (§5.1)
  name           VARCHAR(80)   NOT NULL,
  section        VARCHAR(30),
  is_active      BOOLEAN       NOT NULL DEFAULT TRUE
);

CREATE UNIQUE INDEX idx_production_lines_tenant_code ON production_lines(tenant_id, code);
CREATE INDEX idx_production_lines_dept ON production_lines(department_id);

CREATE TABLE cost_centers (
  id             UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      UUID          NOT NULL REFERENCES tenants(id),
  plant_id       UUID          NOT NULL REFERENCES plants(id),
  department_id  UUID          REFERENCES departments(id),  -- nullable: a cost center can span departments
  code           VARCHAR(20)   NOT NULL,
  name           VARCHAR(80)   NOT NULL,
  is_active      BOOLEAN       NOT NULL DEFAULT TRUE
);

CREATE UNIQUE INDEX idx_cost_centers_tenant_code ON cost_centers(tenant_id, code);
