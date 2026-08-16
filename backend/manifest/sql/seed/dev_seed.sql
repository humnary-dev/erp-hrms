-- Local dev fixture data: one tenant, one plant/department/line/cost-center, a shift/grade/union,
-- two employment-contract types, one nationality, and two employees. Idempotent (ON CONFLICT DO
-- NOTHING keyed on fixed UUIDs below) so it's safe to re-run against a dev DB.
--
-- NOT for staging/prod — this is dev-only convenience data, run explicitly via
-- `go run ./hack/seed`, never as part of the migrate chain.
--
-- national_id below is stored in plaintext: Phase 2's field-level encryption (gdb hook) isn't wired
-- up yet in this Phase 0/1 pass, so seeding through raw SQL can't route through it. Once Phase 2
-- lands, this file should seed through the application's create-employee path instead, or the
-- encryption hook needs a bypass for direct-SQL seeding — flag before using this file's employees
-- as anything but throwaway local dev data.

BEGIN;

-- Migration 000020 enables FORCE ROW LEVEL SECURITY on every tenant-scoped table, which applies to
-- every role including the owner — so even this seed script needs app.current_tenant set, the same
-- way Phase 2's tenant resolution middleware sets it per-request (docs/MULTI_TENANCY.md). SET LOCAL
-- scopes it to this transaction only.
SET LOCAL app.current_tenant = '00000000-0000-0000-0000-000000000001';

INSERT INTO tenants (id, slug, company_name, plan, is_active)
VALUES ('00000000-0000-0000-0000-000000000001', 'dev-factory', 'Dev Factory Co.', 'ENTERPRISE', TRUE)
ON CONFLICT (id) DO NOTHING;

-- password_hash below is bcrypt("DevPassword123!") — generated via `go run ./hack/hash-password
-- 'DevPassword123!'` (internal/logic/auth's real POST /auth/login checks against this column).
-- ON CONFLICT ... DO UPDATE (unlike every other seed row's DO NOTHING) so re-running this file
-- against a DB that already has these two users from before migration 000028 actually backfills
-- the hash instead of silently leaving it NULL forever.
INSERT INTO users (id, tenant_id, email, full_name, role, is_active, password_hash)
VALUES
  ('00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000001', 'hr.admin@dev-factory.test', 'Dev HR Admin', 'HR_ADMIN', TRUE, '$2a$12$tdet6rYvh6aDMQyibU35f.SLs9jpImIyXjy07I9GF761oUMmSiSyy'),
  ('00000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-000000000001', 'sysadmin@dev-factory.test', 'Dev System Admin', 'SYSTEM_ADMIN', TRUE, '$2a$12$tdet6rYvh6aDMQyibU35f.SLs9jpImIyXjy07I9GF761oUMmSiSyy')
ON CONFLICT (id) DO UPDATE SET password_hash = excluded.password_hash;

INSERT INTO plants (id, tenant_id, code, name, address, timezone, is_active)
VALUES ('00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000001', 'PU2', 'Pune Unit-2', '123 Industrial Rd', 'Asia/Phnom_Penh', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO departments (id, tenant_id, plant_id, code, name, authorized_headcount, is_active)
VALUES ('00000000-0000-0000-0000-000000000301', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000201', 'ASM3', 'Assembly Line 3', 50, TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO production_lines (id, tenant_id, plant_id, department_id, code, name, section, is_active)
VALUES ('00000000-0000-0000-0000-000000000401', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000301', 'BAY-D', 'Bay D', 'assembly', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO cost_centers (id, tenant_id, plant_id, department_id, code, name, is_active)
VALUES ('00000000-0000-0000-0000-000000000501', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000301', 'CC-ASM3-PU2', 'Assembly 3 Cost Center', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO tbl_employment_contract (id, tenant_id, code, name, other_name, default_duration_months, default_basic_wage_monthly, is_active, display_order)
VALUES
  ('00000000-0000-0000-0000-000000000601', '00000000-0000-0000-0000-000000000001', 'PERMANENT', 'Permanent UDC Agreement', 'កិច្ចសន្យាការងារមិនកំណត់រយះពេល (UDC Permanent)', NULL, 250.00, TRUE, 1),
  ('00000000-0000-0000-0000-000000000602', '00000000-0000-0000-0000-000000000001', 'PROBATION', 'Probation Agreement', 'កិច្ចសន្យាសាកល្បងការងារ (Probation)', 3, 220.00, TRUE, 2)
ON CONFLICT (id) DO NOTHING;

INSERT INTO tbl_nationality (id, name, iso_code)
VALUES ('00000000-0000-0000-0000-000000000701', 'Cambodian', 'KH')
ON CONFLICT (id) DO NOTHING;

INSERT INTO tbl_shift (id, tenant_id, code, name, working_day_per_month, working_hour_per_day, total_limited_come_late_and_leave_early_per_month, off_day, is_active)
VALUES ('00000000-0000-0000-0000-000000000801', '00000000-0000-0000-0000-000000000001', 'MS-01', 'MS', 26, 8.00, 3, 0, TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO tbl_grade (id, tenant_id, name, other_name, point)
VALUES ('00000000-0000-0000-0000-000000000901', '00000000-0000-0000-0000-000000000001', 'L1', 'Line Operator', 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO tbl_union (id, tenant_id, name, other_name, local_no, contribute_fee)
VALUES ('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-000000000001', 'Factory Workers Union', NULL, 'FWU-01', 1.00)
ON CONFLICT (id) DO NOTHING;

-- One row per tenant, both singletons keyed on tenant_id.
INSERT INTO employee_code_config (tenant_id, scheme, static_prefix, number_digit_length, separator, updated_by)
VALUES ('00000000-0000-0000-0000-000000000001', 'PREFIX_GLOBAL_NUMBER', 'EMP', 5, '-', '00000000-0000-0000-0000-000000000102')
ON CONFLICT (tenant_id) DO NOTHING;

INSERT INTO profile_setting (tenant_id, updated_by)
VALUES ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000102')
ON CONFLICT (tenant_id) DO NOTHING;

-- Statutory default entitlement tier every tenant starts with (todos/Settings_Module_backend.md
-- Phase 1): start_year=0 covers every employee from day one until higher tiers are added.
INSERT INTO annual_leave_entitle_setting (id, tenant_id, start_year, annual_leave_amount_per_year, updated_by)
VALUES ('00000000-0000-0000-0000-000000000c01', '00000000-0000-0000-0000-000000000001', 0, 18.00, '00000000-0000-0000-0000-000000000102')
ON CONFLICT (tenant_id, start_year) DO NOTHING;

-- Tenant-wide counter (line_id NULL) backing PREFIX_GLOBAL_NUMBER, pre-advanced past the two
-- employees seeded below.
INSERT INTO employee_code_counters (id, tenant_id, line_id, last_seq_no)
VALUES ('00000000-0000-0000-0000-000000000b01', '00000000-0000-0000-0000-000000000001', NULL, 2)
ON CONFLICT (id) DO NOTHING;

INSERT INTO employees (
  id, emp_code, emp_code_seq_no, badge_no, national_id, national_id_hash,
  full_name, date_of_birth, gender, mobile_primary,
  employment_contract_id, basic_wage_monthly, join_date, employee_status,
  pay_frequency, currency, nationality_id,
  plant_id, department_id, line_id, shift_id, grade_id,
  created_at, created_by, updated_at, updated_by, tenant_id
) VALUES
  ('00000000-0000-0000-0000-000000001001', 'EMP-00001', 1, '14412001', 'KH-NATID-0001',
   encode(digest('KH-NATID-0001', 'sha256'), 'hex'),
   'Ramesh Thorat', '1990-03-15', 'MALE', '+855-12-345001',
   '00000000-0000-0000-0000-000000000601', 250.00, '2021-03-15', 'ACTIVE',
   'MONTHLY', 'USD', '00000000-0000-0000-0000-000000000701',
   '00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000301',
   '00000000-0000-0000-0000-000000000401', '00000000-0000-0000-0000-000000000801',
   '00000000-0000-0000-0000-000000000901',
   now(), '00000000-0000-0000-0000-000000000101', now(), '00000000-0000-0000-0000-000000000101',
   '00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000001002', 'EMP-00002', 2, '14412002', 'KH-NATID-0002',
   encode(digest('KH-NATID-0002', 'sha256'), 'hex'),
   'Sopheak Chan', '1995-07-22', 'FEMALE', '+855-12-345002',
   '00000000-0000-0000-0000-000000000602', 220.00, '2024-01-08', 'PROBATION',
   'MONTHLY', 'USD', '00000000-0000-0000-0000-000000000701',
   '00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000301',
   '00000000-0000-0000-0000-000000000401', '00000000-0000-0000-0000-000000000801',
   '00000000-0000-0000-0000-000000000901',
   now(), '00000000-0000-0000-0000-000000000101', now(), '00000000-0000-0000-0000-000000000101',
   '00000000-0000-0000-0000-000000000001')
ON CONFLICT (id) DO NOTHING;

INSERT INTO employee_code_history (id, employee_id, emp_code, line_id, change_reason, tenant_id)
VALUES
  ('00000000-0000-0000-0000-000000001101', '00000000-0000-0000-0000-000000001001', 'EMP-00001', '00000000-0000-0000-0000-000000000401', 'INITIAL_ASSIGN', '00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000001102', '00000000-0000-0000-0000-000000001002', 'EMP-00002', '00000000-0000-0000-0000-000000000401', 'INITIAL_ASSIGN', '00000000-0000-0000-0000-000000000001')
INSERT INTO tbl_biometric_device (id, tenant_id, plant_id, name, ip_address, device_type, location, status)
VALUES
  ('00000000-0000-0000-0000-000000001201', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000201', 'Gate 1 Main Turnstile Biometric Scanner', '192.168.100.10', 'FINGERPRINT_CARD', 'Gate 1 Entrance', 'ONLINE'),
  ('00000000-0000-0000-0000-000000001202', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000201', 'Sewing Floor Entrance Facial Terminal', '192.168.100.11', 'FACE_RECOGNITION', 'Sewing Floor 1', 'ONLINE')
ON CONFLICT (id) DO NOTHING;

COMMIT;
