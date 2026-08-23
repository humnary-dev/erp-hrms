# Module 5 — Compliance & Safety (K3)

Source: [modules/MOD-05_Compliance_Safety.md](../modules/MOD-05_Compliance_Safety.md) · Depends on: [03-workforce.md](03-workforce.md)

Tables: CERT_TYPES, EMPLOYEE_CERTS, SAFETY_INCIDENTS, TRAINING_PROGRAMS, TRAINING_SESSIONS, TRAINING_ATTENDANCE

```mermaid
erDiagram
    CERT_TYPES ||--o{ EMPLOYEE_CERTS : "issued as"
    EMPLOYEES ||--o{ EMPLOYEE_CERTS : "holds"
    DEPARTMENTS ||--o{ SAFETY_INCIDENTS : "occurs in"
    PLANTS ||--o{ SAFETY_INCIDENTS : "occurs in"
    EMPLOYEES ||--o{ SAFETY_INCIDENTS : "injured in"
    TRAINING_PROGRAMS ||--o{ TRAINING_SESSIONS : "scheduled as"
    CERT_TYPES ||--o{ TRAINING_PROGRAMS : "awarded on completion"
    TRAINING_SESSIONS ||--o{ TRAINING_ATTENDANCE : "records"
    EMPLOYEES ||--o{ TRAINING_ATTENDANCE : "attends"
    TRAINING_ATTENDANCE ||--o| EMPLOYEE_CERTS : "issues on pass"
```

## CERT_TYPES

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| code | VARCHAR(20) | e.g. K3_UMUM, K3_WELDER, K3_LISTRIK, AWS_D1 |
| name | VARCHAR(100) | |
| issuing_body | VARCHAR(100) | e.g. Kemnaker, Disnaker, AWS, BNSP |
| validity_years | INTEGER | Default 3 |
| is_mandatory | BOOLEAN | Default true |
| applies_to_positions | TEXT[] | NULL = all positions |
| renewal_notice_days | INTEGER[] | Default `{30,7,1}` — alert tiers |
| tenant_id | UUID | FK → tenants(id) |

## EMPLOYEE_CERTS

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| employee_id | UUID | FK → employees(id) |
| cert_type_id | UUID | FK → cert_types(id) |
| cert_number | VARCHAR(60) | |
| issued_by | VARCHAR(100) | |
| issued_date / expiry_date | DATE | |
| document_url | TEXT | Scanned cert file |
| status | ENUM | VALID / EXPIRING_SOON / EXPIRED / REVOKED, default VALID |
| last_reminder_sent | TIMESTAMPTZ | |
| is_current | BOOLEAN | Default true |
| verified_by / verified_at | UUID / TIMESTAMPTZ | verified_by FK → users(id) |
| created_at / created_by | TIMESTAMPTZ / UUID | created_by FK → users(id) |
| tenant_id | UUID | FK → tenants(id) |

At expiry, `status` flips to `EXPIRED` and the employee is flagged for MOD-02 to block hazardous-shift assignment (§5.2) — not a hard block on other work, just that cert's associated duty.
Indexes: `(employee_id, cert_type_id)` (partial, current); `(expiry_date, status)` (partial, current); `(status, tenant_id)`.

## SAFETY_INCIDENTS

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| incident_no | VARCHAR(20) | UNIQUE, server-generated, format `INC/{YEAR}/{DEPT}/{SEQ}` |
| incident_datetime | TIMESTAMPTZ | |
| location | VARCHAR(120) | |
| department_id | UUID | FK → departments(id) |
| plant_id | UUID | FK → plants(id) |
| incident_type | ENUM | LTI / FIRST_AID / NEAR_MISS / PROPERTY_DAMAGE / ENVIRONMENTAL / FATALITY |
| severity | ENUM | LOW / MEDIUM / HIGH / CRITICAL |
| injured_employee_id | UUID | FK → employees(id), nullable — NULL for near-miss/property-only |
| witnesses | UUID[] | Array of employees(id) |
| description / immediate_action | TEXT | |
| lost_days | INTEGER | Default 0 — feeds LTIFR |
| return_to_work_date | DATE | |
| restricted_duty / restricted_duty_days | BOOLEAN / INTEGER | |
| investigation_status | ENUM | OPEN / INVESTIGATING / RCA_PENDING / CLOSED, default OPEN |
| assigned_to | UUID | FK → users(id) |
| rca_summary / corrective_actions | TEXT | |
| closure_date / closed_by | DATE / UUID | closed_by FK → users(id) |
| reported_to_disnaker / disnaker_report_date / disnaker_ref | BOOLEAN / DATE / VARCHAR(60) | LTI must report within 48h (§5.4) |
| created_at / created_by | TIMESTAMPTZ / UUID | created_by FK → users(id) |
| tenant_id | UUID | FK → tenants(id) |

Indexes: `incident_datetime DESC`; `(department_id, incident_datetime)`; `(incident_type, incident_datetime)`; `investigation_status` (partial, not closed).

## TRAINING_PROGRAMS

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| code | VARCHAR(20) | |
| name | VARCHAR(120) | |
| category | ENUM | MANDATORY_K3 / EMERGENCY / JOB_SPECIFIC / REFRESHER |
| duration_hours | DECIMAL(4,1) | |
| validity_years | INTEGER | NULL = one-time, no expiry |
| requires_cert_id | UUID | FK → cert_types(id) — cert awarded on pass |
| tenant_id | UUID | FK → tenants(id) |

## TRAINING_SESSIONS

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| program_id | UUID | FK → training_programs(id) |
| session_date | DATE | |
| location / trainer_name | VARCHAR(80) | |
| max_participants | INTEGER | |
| status | ENUM | SCHEDULED / COMPLETED / CANCELLED, default SCHEDULED |
| notes | TEXT | |
| created_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

## TRAINING_ATTENDANCE

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| session_id | UUID | FK → training_sessions(id) |
| employee_id | UUID | FK → employees(id) |
| status | ENUM | ENROLLED / ATTENDED / ABSENT / EXCUSED, default ENROLLED |
| score | DECIMAL(5,2) | |
| passed | BOOLEAN | |
| cert_issued_id | UUID | FK → employee_certs(id) — auto-created when passed = true and program links to a cert type (§5.5) |
| created_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(session_id, employee_id)`.

---

### Safety KPI Reference (§1.3)

| KPI | Formula | Target |
|---|---|---|
| LTIFR | (LTI count × 1,000,000) / hours worked | < 2.0 |
| TRIFR | (Total recordable × 1,000,000) / hours worked | < 5.0 |
| DART Rate | (Days away/restricted × 200,000) / hours worked | < 1.5 |

---

*Prev: ← [06g-seniority_payment.md](06g-seniority_payment.md) · Next: → [08-analytics.md](08-analytics.md)*
