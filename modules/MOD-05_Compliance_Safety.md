# MOD-05 · Compliance & Safety Module
**System:** Factory HRMS · Manufacturing-Grade  
**Module ID:** MOD-05  
**Module Name:** Compliance & Safety (K3)  
**Version:** 1.0  
**Status:** Blueprint · Ready for Development  
**Depends on:** MOD-01 (employee master, department, position) · MOD-03 (T&A for incident timestamp validation)  
**Consumed by:** MOD-06 Analytics · MOD-07 ESS (certificate status visibility)

---

## 1. MODULE OVERVIEW

### 1.1 Purpose

MOD-05 manages **Keselamatan dan Kesehatan Kerja (K3)** — workplace safety and regulatory compliance for the manufacturing facility. It tracks employee safety certificates and their expiry dates, records incidents and near-misses, manages safety training programs, and computes key safety KPIs such as LTIFR (Lost Time Injury Frequency Rate) and TRIFR.

The module aligns with Indonesian K3 standards (UU No.1/1970, Permenaker No.5/1996) and OHSAS 18001 / ISO 45001.

### 1.2 Scope

| In Scope | Out of Scope |
|---|---|
| Safety certificate registry per employee | BPJS Ketenagakerjaan claims (→ external) |
| Certificate expiry alerts (30/7/1 day) | PPE procurement / inventory |
| Incident & near-miss log | Medical treatment billing |
| Root cause analysis (RCA) tracking | General HR discipline (→ MOD-01) |
| Safety training schedule & attendance | Production / MES downtime data |
| LTIFR, TRIFR, DART rate KPIs | Legal liability management |
| Regulatory inspection log | |
| Safety drill attendance | |

### 1.3 Safety KPI Definitions

| KPI | Formula | Target |
|---|---|---|
| LTIFR | (Lost Time Injuries × 1,000,000) / Hours Worked | < 2.0 |
| TRIFR | (Total Recordable Injuries × 1,000,000) / Hours Worked | < 5.0 |
| DART Rate | (Days Away/Restricted × 200,000) / Hours Worked | < 1.5 |
| Near Miss Rate | Near Misses / Total Incidents × 100% | > 60% (report culture) |
| Cert Compliance | Employees with all valid certs / Total × 100% | > 95% |

### 1.4 User Roles

| Role | Access | Can Do |
|---|---|---|
| HSE_OFFICER | Full | All incidents, training, cert management |
| HR_ADMIN | Full | All functions |
| SUPERVISOR | Own team | Report incidents, view team certs |
| PLANT_MANAGER | Read all + approve RCA | View all, approve RCA closure |
| EMPLOYEE | Own cert status only | View own certs, view training schedule |

---

## 2. INFORMATION ARCHITECTURE

### 2.1 Navigation Tree

- 🦺 **COMPLIANCE** `[Alt+5]`
  - **Safety Dashboard** — default landing
    - LTIFR / TRIFR / DART gauge cards
    - Days since last LTI counter
    - Open incidents count, cert expiry alerts
    - Incident trend chart (12-month)
  - **Certificate Registry**
    - All-employee certificate list with status (Valid / Expiring / Expired)
    - Per-employee certificate detail
    - Bulk renewal reminders
    - Upload / replace certificate documents
  - **Incident Log**
    - All incidents (filter: type, dept, severity, date)
    - Log new incident
    - Incident detail + RCA tracking
    - Investigation status workflow
  - **Safety Training**
    - Training program catalog
    - Scheduled training sessions
    - Attendance per session
    - Training completion per employee
  - **Inspection Log**
    - Internal safety audits
    - External / government inspections
    - Finding resolution tracking
  - **Reports**
    - Monthly K3 report (for Disnaker)
    - LTIFR trend
    - Certificate compliance by department
    - Training completion rate

---

## 3. DATA MODEL

### 3.1 Certificate Types: `cert_types`

```sql
CREATE TABLE cert_types (
  id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  code              VARCHAR(20)  NOT NULL,       -- K3_UMUM, K3_WELDER, K3_LISTRIK, AWS_D1, etc.
  name              VARCHAR(100) NOT NULL,
  issuing_body      VARCHAR(100),                -- Kemnaker, Disnaker, AWS, BNSP
  validity_years    INTEGER      NOT NULL DEFAULT 3,
  is_mandatory      BOOLEAN      NOT NULL DEFAULT TRUE,
  applies_to_positions TEXT[],                   -- null = all positions
  renewal_notice_days INTEGER[]  NOT NULL DEFAULT '{30,7,1}',
  tenant_id         UUID         NOT NULL REFERENCES tenants(id)
);
```

### 3.2 Employee Certificates: `employee_certs`

```sql
CREATE TABLE employee_certs (
  id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id       UUID         NOT NULL REFERENCES employees(id),
  cert_type_id      UUID         NOT NULL REFERENCES cert_types(id),
  cert_number       VARCHAR(60)  NOT NULL,
  issued_by         VARCHAR(100) NOT NULL,
  issued_date       DATE         NOT NULL,
  expiry_date       DATE         NOT NULL,
  document_url      TEXT,                        -- scanned cert file
  status            VARCHAR(20)  NOT NULL DEFAULT 'VALID'
                    CHECK (status IN ('VALID','EXPIRING_SOON','EXPIRED','REVOKED')),
  last_reminder_sent TIMESTAMPTZ,
  is_current        BOOLEAN      NOT NULL DEFAULT TRUE,
  verified_by       UUID         REFERENCES users(id),
  verified_at       TIMESTAMPTZ,
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
  created_by        UUID         NOT NULL REFERENCES users(id),
  tenant_id         UUID         NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_cert_employee    ON employee_certs(employee_id, cert_type_id) WHERE is_current = TRUE;
CREATE INDEX idx_cert_expiry      ON employee_certs(expiry_date, status) WHERE is_current = TRUE;
CREATE INDEX idx_cert_status      ON employee_certs(status, tenant_id);
```

### 3.3 Incidents: `safety_incidents`

```sql
CREATE TABLE safety_incidents (
  id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_no       VARCHAR(20)  NOT NULL UNIQUE,  -- INC/2026/FAB/0044
  incident_datetime TIMESTAMPTZ  NOT NULL,
  location          VARCHAR(120) NOT NULL,
  department_id     UUID         REFERENCES departments(id),
  plant_id          UUID         REFERENCES plants(id),

  incident_type     VARCHAR(30)  NOT NULL
                    CHECK (incident_type IN ('LTI','FIRST_AID','NEAR_MISS','PROPERTY_DAMAGE','ENVIRONMENTAL','FATALITY')),
  severity          VARCHAR(20)  NOT NULL
                    CHECK (severity IN ('LOW','MEDIUM','HIGH','CRITICAL')),

  -- People involved
  injured_employee_id UUID       REFERENCES employees(id),  -- null for near-miss / property
  witnesses         UUID[],

  description       TEXT         NOT NULL,
  immediate_action  TEXT,

  -- LTI tracking
  lost_days         INTEGER      NOT NULL DEFAULT 0,
  return_to_work_date DATE,
  restricted_duty   BOOLEAN      NOT NULL DEFAULT FALSE,
  restricted_duty_days INTEGER   NOT NULL DEFAULT 0,

  -- Investigation
  investigation_status VARCHAR(20) NOT NULL DEFAULT 'OPEN'
                    CHECK (investigation_status IN ('OPEN','INVESTIGATING','RCA_PENDING','CLOSED')),
  assigned_to       UUID         REFERENCES users(id),
  rca_summary       TEXT,
  corrective_actions TEXT,
  closure_date      DATE,
  closed_by         UUID         REFERENCES users(id),

  -- Reporting
  reported_to_disnaker BOOLEAN   NOT NULL DEFAULT FALSE,
  disnaker_report_date DATE,
  disnaker_ref      VARCHAR(60),

  created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
  created_by        UUID         NOT NULL REFERENCES users(id),
  tenant_id         UUID         NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_incident_date    ON safety_incidents(incident_datetime DESC);
CREATE INDEX idx_incident_dept    ON safety_incidents(department_id, incident_datetime);
CREATE INDEX idx_incident_type    ON safety_incidents(incident_type, incident_datetime);
CREATE INDEX idx_incident_open    ON safety_incidents(investigation_status) WHERE investigation_status != 'CLOSED';
```

### 3.4 Safety Training: `training_programs` + `training_sessions` + `training_attendance`

```sql
CREATE TABLE training_programs (
  id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  code            VARCHAR(20)  NOT NULL,
  name            VARCHAR(120) NOT NULL,
  category        VARCHAR(40)  NOT NULL,  -- MANDATORY_K3 | EMERGENCY | JOB_SPECIFIC | REFRESHER
  duration_hours  NUMERIC(4,1) NOT NULL,
  validity_years  INTEGER,                -- null = one-time, no expiry
  requires_cert_id UUID        REFERENCES cert_types(id),
  tenant_id       UUID         NOT NULL REFERENCES tenants(id)
);

CREATE TABLE training_sessions (
  id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id      UUID         NOT NULL REFERENCES training_programs(id),
  session_date    DATE         NOT NULL,
  location        VARCHAR(80),
  trainer_name    VARCHAR(80),
  max_participants INTEGER,
  status          VARCHAR(20)  NOT NULL DEFAULT 'SCHEDULED'
                  CHECK (status IN ('SCHEDULED','COMPLETED','CANCELLED')),
  notes           TEXT,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  tenant_id       UUID         NOT NULL REFERENCES tenants(id)
);

CREATE TABLE training_attendance (
  id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id      UUID         NOT NULL REFERENCES training_sessions(id),
  employee_id     UUID         NOT NULL REFERENCES employees(id),
  status          VARCHAR(20)  NOT NULL DEFAULT 'ENROLLED'
                  CHECK (status IN ('ENROLLED','ATTENDED','ABSENT','EXCUSED')),
  score           NUMERIC(5,2),
  passed          BOOLEAN,
  cert_issued_id  UUID         REFERENCES employee_certs(id),
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  tenant_id       UUID         NOT NULL REFERENCES tenants(id),
  UNIQUE (session_id, employee_id)
);
```

---

## 4. API CONTRACT

### 4.1 Base URL
```
/api/v1/compliance
```

### 4.2 Endpoints

| Method | Path | Description | Auth Role |
|---|---|---|---|
| `GET` | `/dashboard` | LTIFR, TRIFR, open incidents, cert alerts | HSE_OFFICER, PLANT_MGR |
| `GET` | `/certs` | All employee certs with expiry status | HSE_OFFICER, HR_ADMIN |
| `GET` | `/certs/:employeeId` | Employee's certificate list | HSE_OFFICER, SUPERVISOR (own), EMPLOYEE (own) |
| `POST` | `/certs/:employeeId` | Add / upload new certificate | HSE_OFFICER, HR_ADMIN |
| `PATCH` | `/certs/:certId/verify` | Mark certificate as verified | HSE_OFFICER |
| `GET` | `/certs/expiring` | Certs expiring in next 30 days | HSE_OFFICER, HR_ADMIN |
| `POST` | `/certs/send-reminders` | Trigger renewal reminder emails/notifications | HSE_OFFICER |
| `GET` | `/incidents` | Incident list (filterable) | HSE_OFFICER+, PLANT_MGR |
| `POST` | `/incidents` | Log new incident | HSE_OFFICER, SUPERVISOR |
| `GET` | `/incidents/:id` | Incident detail + RCA | HSE_OFFICER+, PLANT_MGR |
| `PATCH` | `/incidents/:id` | Update incident (status, RCA, corrective actions) | HSE_OFFICER, PLANT_MGR |
| `POST` | `/incidents/:id/close` | Close incident with closure summary | HSE_OFFICER, PLANT_MGR |
| `GET` | `/training/programs` | Training catalog | All |
| `GET` | `/training/sessions` | Scheduled sessions | All |
| `POST` | `/training/sessions` | Create training session | HSE_OFFICER, HR_ADMIN |
| `POST` | `/training/sessions/:id/attendance` | Record attendance | HSE_OFFICER |
| `GET` | `/training/completion/:employeeId` | Training completion for employee | HSE_OFFICER, SUPERVISOR (own) |
| `GET` | `/reports/ltifr` | LTIFR trend report | HSE_OFFICER, PLANT_MGR |
| `GET` | `/reports/cert-compliance` | Cert compliance by department | HSE_OFFICER, HR_ADMIN |

---

## 5. BUSINESS RULES

### 5.1 LTIFR Calculation
```
Hours Worked = SUM(regular_hours) from MOD-03 for the period
LTIFR = (COUNT(incidents WHERE type='LTI') × 1,000,000) / Hours Worked
```
Computed monthly, stored as a snapshot for trend reporting.

### 5.2 Certificate Expiry Alerts
- Daily scheduled job scans `employee_certs` where `expiry_date <= now() + 30 days`
- Sends notification to: employee (via ESS), direct supervisor, HSE_OFFICER
- At 7 days: escalates to PLANT_MANAGER
- At 0 days (expired): sets status = `EXPIRED`; restricts employee from high-risk work assignments (flag read by MOD-02 roster when assigning to hazardous shifts)

### 5.3 Mandatory Certificate Rule
- Certain positions require specific certificates (configured in `cert_types.applies_to_positions`)
- When assigning a position in MOD-01, the system checks `employee_certs` for required certs
- Missing mandatory cert triggers a warning (not a hard block — HSE_OFFICER must acknowledge)

### 5.4 Incident Reporting Timeline
- All LTI incidents must be reported to Disnaker within 2×24 hours (UU No.1/1970 Pasal 11)
- System raises alert if `reported_to_disnaker = FALSE` and incident_datetime + 48h has passed
- Fatality incidents: immediate escalation to PLANT_MANAGER and HR_ADMIN via push notification

### 5.5 Training Completion
- When `training_attendance.passed = TRUE` and training links to a cert type, system auto-creates `employee_certs` entry
- Training record becomes evidence attached to the certificate in the document vault

---

## 6. SCREEN WIREFRAMES

### 6.1 Screen: Safety Dashboard

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│ COMPLIANCE & SAFETY · K3 DASHBOARD · PT. Steel Indo                  [+ Log Incident]  │
├──────────────────┬──────────────────┬──────────────────┬────────────────────────────────┤
│  LTIFR           │  TRIFR           │  DART Rate       │  DAYS SINCE LAST LTI           │
│  ████ 1.24       │  ████ 3.10       │  ██ 0.82         │                                │
│  Target: < 2.0   │  Target: < 5.0   │  Target: < 1.5   │         ░░░░ 47 ░░░░           │
│  ✅ On Track      │  ✅ On Track      │  ✅ On Track      │         days injury-free       │
├──────────────────┴──────────────────┴──────────────────┴────────────────────────────────┤
│  OPEN INCIDENTS (3)              │  CERT ALERTS                                         │
│  INC/2026/FAB/0044  HIGH   RCA   │  ⚠ EXPIRING in 30 days:  12 employees              │
│  INC/2026/ASM/0041  MEDIUM INVEST│  🔴 EXPIRED (active):     3 employees               │
│  INC/2026/LOG/0039  LOW    OPEN  │  [View All Alerts]                                  │
│  [View All Incidents]            │                                                      │
├──────────────────────────────────┴──────────────────────────────────────────────────────┤
│  INCIDENT TREND — Last 12 Months (Near-Miss + LTI + First Aid)                         │
│  10│         ▄                                                                          │
│   8│     ▄  ███                                                                         │
│   6│    ████████     ▄         ▄                                                        │
│   4│  ▄ ████████   ███    ▄  ███  ▄                                                    │
│   2│ ██ ████████  █████  ██ █████ ██   ▄                                               │
│   0└──────────────────────────────────────────── Jul'25 → Jul'26                        │
│     ■ Near-Miss  ■ First Aid  ■ LTI                                                    │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

### 6.2 Screen: Certificate Registry

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│ CERTIFICATE REGISTRY                         [Send Renewal Reminders] [📥 Export]       │
│ Filter: [All Depts ▾] [Status: All ▾]  Certificate compliance: 94.2% (459/487)         │
├────────────────────┬────────────────────┬──────────┬──────────┬──────────┬──────────────┤
│ EMPLOYEE           │ CERTIFICATE TYPE   │ ISSUED   │ EXPIRY   │ STATUS   │ ACTION       │
├────────────────────┼────────────────────┼──────────┼──────────┼──────────┼──────────────┤
│ Budi Wicaksono     │ K3 Umum            │ 2023-01  │ 2026-01  │✅ VALID  │ 📄 View      │
│ Budi Wicaksono     │ AWS D1.1 Welding   │ 2023-06  │ 2026-06  │⚠ 12 days│ ↻ Renew      │
│ Siti Rahayu        │ K3 Umum            │ 2022-08  │ 2025-08  │🔴 EXPIRED│ ↻ Renew      │
│ Ahmad Hidayat      │ K3 Listrik         │ 2024-02  │ 2027-02  │✅ VALID  │ 📄 View      │
│ Rizky Kurniawan    │ Forklift (SIO)     │ 2024-08  │ 2026-08  │⚠ 37 days│ ↻ Renew      │
├────────────────────┴────────────────────┴──────────┴──────────┴──────────┴──────────────┤
│ 3 expired · 12 expiring in 30 days · [Select All Expiring] [Bulk Send Reminder]         │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

### 6.3 Screen: Incident Log

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│ INCIDENT LOG · All Departments · Jan–Jul 2026           [+ Log Incident] [📥 Export]    │
│ Filter: [All Types ▾] [All Severity ▾] [All Depts ▾] [Status ▾]                        │
├──────────────────┬───────────────┬──────┬─────────┬──────────┬────────┬─────────────────┤
│ INCIDENT NO      │ DATE          │ TYPE │ SEV     │ EMPLOYEE │ STATUS │ OPEN DAYS       │
├──────────────────┼───────────────┼──────┼─────────┼──────────┼────────┼─────────────────┤
│ INC/2026/FAB/0044│ 20 Jul 2026   │ LTI  │🔴 HIGH  │ EMP-0087 │ RCA    │ 4 days          │
│ INC/2026/ASM/0041│ 15 Jul 2026   │ NEAR │🟡 MED   │ —        │ INVEST │ 9 days          │
│ INC/2026/LOG/0039│ 10 Jul 2026   │ FIRST│🟢 LOW   │ EMP-1102 │ OPEN   │ 14 days         │
│ INC/2026/FAB/0031│ 02 Jun 2026   │ NEAR │🟡 MED   │ —        │ CLOSED │ ✓ Resolved      │
│ INC/2026/QC/0028 │ 18 May 2026   │ FIRST│🟢 LOW   │ EMP-0587 │ CLOSED │ ✓ Resolved      │
└──────────────────┴───────────────┴──────┴─────────┴──────────┴────────┴─────────────────┘
  ⚠ INC/2026/FAB/0044: LTI must be reported to Disnaker — 28h elapsed (48h limit approaching)
```

---

## 7. INTEGRATION CONTRACTS

### Outbound Events

```
Event: CERT_EXPIRING
Payload: { employee_id, cert_type_id, cert_number, expiry_date, days_remaining }
Consumed by: MOD-07 ESS (notify employee), MOD-02 (flag for hazardous shift restriction)

Event: CERT_EXPIRED
Payload: { employee_id, cert_type_id }
Consumed by: MOD-02 (restrict from hazardous shift assignments)

Event: INCIDENT_LOGGED
Payload: { incident_id, incident_no, incident_type, severity, department_id }
Consumed by: MOD-06 Analytics (safety KPI refresh)
```

### Inbound Events (Consumed)

```
Event: EMPLOYEE_CREATED (MOD-01)     → Create mandatory cert checklist for position
Event: EMPLOYEE_POSITION_CHANGED (MOD-01) → Re-evaluate required certs for new position
Event: EMPLOYEE_TERMINATED (MOD-01)  → Archive all certificates
Event: ATTENDANCE_LOCKED (MOD-03)    → Hours worked data for LTIFR calculation
```

---

## 8. SECURITY & COMPLIANCE CHECKLIST

- [ ] Incident data accessible to HSE_OFFICER and PLANT_MANAGER — supervisors see own-dept only
- [ ] Medical details of injured employees (if captured) treated as health data under PDPA
- [ ] Disnaker reporting deadline (48h LTI) enforced with automated escalation alert
- [ ] Certificate documents (scanned) encrypted at rest; signed URLs expire in 30 seconds
- [ ] Fatality incidents trigger immediate push notification to PLANT_MANAGER and HR_ADMIN
- [ ] All incident records retained permanently (no purge — statutory and legal hold)
- [ ] Training completion records retained for 5 years minimum

---

## 9. DEVELOPMENT CHECKLIST

- [ ] DB migrations: cert_types, employee_certs, safety_incidents, training_programs, training_sessions, training_attendance
- [ ] Daily cert expiry cron job with tiered alert dispatch
- [ ] LTIFR / TRIFR / DART calculator (monthly snapshot materialized)
- [ ] Incident number auto-generator (INC/{YEAR}/{DEPT}/{SEQ})
- [ ] Disnaker deadline alert engine (48h LTI rule)
- [ ] Mandatory cert checklist auto-create on EMPLOYEE_CREATED
- [ ] API: all endpoints with role-based access
- [ ] Event publisher: CERT_EXPIRING, CERT_EXPIRED, INCIDENT_LOGGED
- [ ] Event consumer: EMPLOYEE_CREATED, EMPLOYEE_POSITION_CHANGED, EMPLOYEE_TERMINATED, ATTENDANCE_LOCKED
- [ ] Frontend: Safety dashboard with KPI gauges and trend chart
- [ ] Frontend: Certificate registry with bulk renewal reminders
- [ ] Frontend: Incident log + RCA workflow
- [ ] Frontend: Training program + session management
- [ ] Tests: LTIFR calculation accuracy
- [ ] Tests: Cert expiry alert timing (30/7/1 day thresholds)
- [ ] Tests: Incident workflow (OPEN → INVESTIGATING → RCA → CLOSED)

---

*MOD-05 · Compliance & Safety · Blueprint v1.0 · Factory HRMS*  
*Prev: ← [MOD-04_Payroll_Engine.md] · Next: → [MOD-06_Analytics.md]*
