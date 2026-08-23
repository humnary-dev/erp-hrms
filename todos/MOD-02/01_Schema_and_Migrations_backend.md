# MOD-02 Task 01: Database Schema & Migrations (Backend)

**Module:** MOD-02 Roster & Shift Management  
**Source Specification:** [`modules/MOD-02_Roster_Shift.md`](file:///Users/humnary/project/erp/hrms/modules/MOD-02_Roster_Shift.md) §3  
**Status:** Planned  

---

## 1. Objectives

Create PostgreSQL database migrations for all tables, indexes, constraints, and materialized views required by MOD-02.

---

## 2. Table Specifications

### 2.1 Table: `shift_types`
Segments and time definitions for shifts (e.g. `A1`, `B2`, `C3`, `MS-1`, `NS-1`).
- `id` (UUID PK default `gen_random_uuid()`)
- `shift_id` (UUID FK -> `tbl_shift(id)`) — parent shift policy
- `code` (VARCHAR(10) NOT NULL) — e.g. `A1`, `B2`, `C3`, `MS-1`
- `name` (VARCHAR(60) NOT NULL)
- `other_name` (VARCHAR(100)) — bilingual/Khmer/Chinese name
- `day_of_week` (SMALLINT CHECK between 0 and 6, nullable for all days)
- `start_time` (TIME NULL)
- `end_time` (TIME NULL)
- `night_shift_start` (TIME NULL)
- `overtime_1_5x_start` (TIME NULL)
- `overtime_2x_start` (TIME NULL)
- `late_grace_minutes` (SMALLINT NOT NULL DEFAULT 0)
- `early_leave_grace_minutes` (SMALLINT NOT NULL DEFAULT 0)
- `shift_premium` (NUMERIC(10,2) NOT NULL DEFAULT 0)
- `is_ot_eligible` (BOOLEAN NOT NULL DEFAULT FALSE)
- `color_hex` (VARCHAR(7) NOT NULL DEFAULT '#94A3B8')
- `is_active` (BOOLEAN NOT NULL DEFAULT TRUE)
- `tenant_id` (UUID NOT NULL REFERENCES tenants(id))
- `created_at` (TIMESTAMPTZ NOT NULL DEFAULT now())
- Indexes: `idx_shift_types_shift` on `(shift_id)`, `idx_shift_types_tenant` on `(tenant_id, code)`

### 2.2 Table: `roster_entries`
Planned daily shift schedule per employee.
- `id` (UUID PK default `gen_random_uuid()`)
- `employee_id` (UUID NOT NULL REFERENCES employees(id))
- `shift_date` (DATE NOT NULL)
- `shift_type_id` (UUID NOT NULL REFERENCES shift_types(id))
- `ot_hours` (NUMERIC(4,2) NULL)
- `ot_authorized_by` (UUID REFERENCES users(id))
- `ot_authorized_at` (TIMESTAMPTZ NULL)
- `ot_reason` (TEXT NULL)
- `status` (VARCHAR(20) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','PUBLISHED','LOCKED')))
- `published_at` (TIMESTAMPTZ NULL)
- `published_by` (UUID REFERENCES users(id))
- `tenant_id` (UUID NOT NULL REFERENCES tenants(id))
- `created_at`, `created_by`, `updated_at`, `updated_by`
- Constraints: `UNIQUE (employee_id, shift_date, shift_type_id)`
- Indexes: `idx_roster_employee_date`, `idx_roster_date_dept`, `idx_roster_status`

### 2.3 Table: `shift_swap_requests`
Employee-initiated shift trades.
- `id` (UUID PK)
- `requester_id` (UUID NOT NULL REFERENCES employees(id))
- `target_id` (UUID REFERENCES employees(id)) — nullable for open request
- `requester_date` (DATE NOT NULL)
- `target_date` (DATE NOT NULL)
- `requester_shift_id` (UUID NOT NULL REFERENCES shift_types(id))
- `target_shift_id` (UUID NOT NULL REFERENCES shift_types(id))
- `reason` (TEXT)
- `status` (VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','ACCEPTED','REJECTED','CANCELLED','APPROVED')))
- `approved_by` (UUID REFERENCES users(id))
- `approved_at` (TIMESTAMPTZ)
- `rejection_reason` (TEXT)
- `tenant_id` (UUID NOT NULL REFERENCES tenants(id))

### 2.4 Table: `holiday_calendar`
- `id` (UUID PK)
- `holiday_from` (DATE NOT NULL)
- `holiday_to` (DATE NOT NULL CHECK (holiday_to >= holiday_from))
- `name` (VARCHAR(100) NOT NULL)
- `other_name` (VARCHAR(100))
- `holiday_type` (VARCHAR(20) NOT NULL CHECK (holiday_type IN ('NATIONAL','COMPANY','OPTIONAL')))
- `applies_to_all` (BOOLEAN NOT NULL DEFAULT TRUE)
- `plant_ids` (UUID[] NULL)
- `tenant_id` (UUID NOT NULL REFERENCES tenants(id))
- Extension: `CREATE EXTENSION IF NOT EXISTS btree_gist;`
- Constraint: `EXCLUDE USING gist (tenant_id WITH =, daterange(holiday_from, holiday_to, '[]') WITH &&)`

### 2.5 Table: `holiday_swaps`
- `id` (UUID PK)
- `swap_type` (VARCHAR(20) NOT NULL CHECK (swap_type IN ('HOLIDAY','WEEKLY_OFF')))
- `original_date` (DATE NOT NULL)
- `holiday_id` (UUID REFERENCES holiday_calendar(id))
- `swapped_date` (DATE NOT NULL)
- `scope` (VARCHAR(20) NOT NULL CHECK (scope IN ('PLANT','EMPLOYEE')))
- `plant_id` (UUID REFERENCES plants(id))
- `employee_id` (UUID REFERENCES employees(id))
- `reason` (TEXT)
- `status` (VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('DRAFT','PENDING','APPROVED','REJECTED','CANCELLED')))
- `approved_by`, `approved_at`, `rejection_reason`
- `tenant_id` (UUID NOT NULL REFERENCES tenants(id))

### 2.6 Materialized View: `ot_usage_summary`
- Aggregates weekly and monthly pre-authorized OT per employee for non-DRAFT entries.
- Unique index on `(employee_id, week_start)`.

---

## 3. Implementation Checklist

- [x] Write UP migration `backend/manifest/sql/migrations/000076_mod02_roster_shift_core.up.sql`.
- [x] Write DOWN migration `backend/manifest/sql/migrations/000076_mod02_roster_shift_core.down.sql`.
- [x] Add RLS policies for `shift_types`, `roster_entries`, `shift_swap_requests`, `holiday_calendar`, and `holiday_swaps`.
- [x] Run migration test via `go run ./hack/migrate up` (verified at version 76).
