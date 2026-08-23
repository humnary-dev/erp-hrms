# MOD-07 · Employee Self-Service Module
**System:** Factory HRMS · Manufacturing-Grade  
**Module ID:** MOD-07  
**Module Name:** Employee Self-Service (ESS)  
**Version:** 1.0  
**Status:** Blueprint · Ready for Development  
**Depends on:** MOD-01 (employee identity) · MOD-03 (attendance records) · MOD-04 (payslips) · MOD-05 (certificate status)  
**Consumed by:** MOD-03 (leave requests) · MOD-02 (shift swap requests)

---

## 1. MODULE OVERVIEW

### 1.1 Purpose

MOD-07 is the **employee-facing portal**. It gives every employee a single, mobile-friendly interface to view their own data — schedule, attendance history, payslips, leave balance — and to perform self-service actions: apply for leave, request shift swaps, update contact information, and download documents. Supervisors also use the ESS portal to approve leave requests and review team attendance without needing access to the full HR admin system.

### 1.2 Scope

| In Scope | Out of Scope |
|---|---|
| Employee dashboard (schedule, attendance, leave balance) | Full HR administration (→ MOD-01) |
| Own payslip history and download | Payroll calculation (→ MOD-04) |
| Leave application (all leave types) | Biometric device management (→ MOD-03) |
| Shift swap request | Incident reporting for non-employees |
| Own attendance history | Change own grade/salary |
| Own certificate status | Create other employees' records |
| Own profile view + contact update | Access other employees' data |
| Supervisor: team leave approval | |
| Supervisor: team attendance overview | |
| Push notifications (leave approved, payslip ready) | |

### 1.3 Leave Types

| Code | Name | Days / Year | Carryover |
|---|---|---|---|
| ANNUAL | Cuti Tahunan | 12 | Max 6 (UU 13/2003) |
| SICK | Sakit (with doctor's note) | Unlimited (BPJS covered) | No |
| MATERNITY | Cuti Melahirkan | 90 days (3 months) | No |
| PATERNITY | Cuti Ayah | 2 days | No |
| EMERGENCY | Cuti Khusus / Darurat | 2 days | No |
| MARRIAGE | Cuti Pernikahan | 3 days | No |
| UNPAID | Cuti Tanpa Gaji | By agreement | No |

### 1.4 Leave Balance Rules
- Annual leave accrues monthly: 1 day per month (eligible after 12 months tenure)
- Employees in first 12 months: no annual leave entitlement
- Carryover: up to 6 days carry to next year; unused remainder forfeits on 31 March
- Sick leave: unlimited with valid doctor's note (BPJS); without note: max 2 days/month treated as unpaid
- Maternity/Paternity: fixed entitlement, does not accrue

### 1.5 User Roles

| Role | Access |
|---|---|
| EMPLOYEE | Own data only — read + self-service actions |
| SUPERVISOR | Own data + own team: leave approval, attendance view |
| ALL_EMPLOYEES | No cross-employee visibility |

---

## 2. INFORMATION ARCHITECTURE

### 2.1 Navigation Tree (Employee View)

- 📱 **MY DASHBOARD** `[Home]`
  - Today's shift + clock-in status card
  - Leave balance summary cards
  - Recent payslip teaser (month + net amount)
  - Pending notifications (leave approved, payslip ready, cert expiry)
- 📅 **MY SCHEDULE**
  - Week view of roster (from MOD-02)
  - [Request Shift Swap] button
- ⏱ **MY ATTENDANCE**
  - Monthly attendance matrix (own record from MOD-03)
  - Anomaly flags with resolution status
  - OT hours this month
- 💰 **MY PAYSLIPS**
  - Payslip list (12 months)
  - Individual payslip detail
  - PDF download
- 🏖 **LEAVE**
  - Leave balance by type
  - Leave application form
  - Own leave history (approved / rejected / pending)
- 👤 **MY PROFILE**
  - View personal info (read-only for sensitive fields)
  - Editable: phone, personal email, emergency contact
  - Own documents (KTP, certs — view only)
  - Own BPJS info (view only)

### 2.2 Navigation Tree (Supervisor View)

ESS adds a **TEAM** section visible to SUPERVISOR role:
- **Team Leave Queue** — pending leave requests from own team
- **Team Attendance** — team attendance summary for current month
- **Team Schedule** — own team's roster grid (read-only, click through to MOD-02)

---

## 3. DATA MODEL

### 3.1 Leave Requests: `ess_leave_requests`

```sql
-- Header row for one leave episode: one leave_type_id, one approval, one date_from–date_to
-- range. Per-day granularity (including partial-hour days) lives in ess_leave_request_lines
-- (3.2) — a header's lines all share its leave_type_id; splitting one date across two
-- different leave types still means two separate header rows.
CREATE TABLE ess_leave_requests (
  id                     UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id            UUID          NOT NULL REFERENCES employees(id),
  leave_type_id          UUID          NOT NULL REFERENCES tbl_leave_type(id),
  date_from              DATE          NOT NULL,   -- MIN of this request's line dates — app-maintained
  date_to                DATE          NOT NULL,   -- MAX of this request's line dates — app-maintained
  total_hours_requested  NUMERIC(6,2)  NOT NULL,   -- SUM of ess_leave_request_lines.hours_requested — app-maintained
  reason                 TEXT,
  attachment_url         TEXT,                     -- doctor's note for sick leave

  status                 VARCHAR(20)   NOT NULL DEFAULT 'PENDING'
                          CHECK (status IN ('PENDING','APPROVED','REJECTED','CANCELLED')),
  approved_by            UUID          REFERENCES users(id),
  approved_at            TIMESTAMPTZ,
  rejection_reason       TEXT,

  -- Cascades to MOD-03 on approval
  ta_processed           BOOLEAN       NOT NULL DEFAULT FALSE,
  ta_processed_at        TIMESTAMPTZ,

  created_at             TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at             TIMESTAMPTZ   NOT NULL DEFAULT now(),
  tenant_id              UUID          NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_ess_leave_emp     ON ess_leave_requests(employee_id, status);
CREATE INDEX idx_ess_leave_pending ON ess_leave_requests(status, date_from) WHERE status = 'PENDING';
```

### 3.2 Leave Request Lines: `ess_leave_request_lines`

```sql
-- One row per calendar date covered by a request, each with its own hours_requested — lets a
-- single leave episode mix a 1-hour day with a full-day day. employee_id is denormalized from
-- the header so attendance processing (MOD-03 attendance_segments, resolution_type =
-- LEAVE_APPLIED) can look up "does this employee have approved leave on this date" without a
-- join. hours_requested is capped at the employee's scheduled shift hours for leave_date.
CREATE TABLE ess_leave_request_lines (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  leave_request_id  UUID          NOT NULL REFERENCES ess_leave_requests(id),
  employee_id       UUID          NOT NULL REFERENCES employees(id),   -- denormalized from the header
  leave_date        DATE          NOT NULL,
  hours_requested   NUMERIC(4,2)  NOT NULL,   -- e.g. 1.00, 4.00, 8.00
  tenant_id         UUID          NOT NULL REFERENCES tenants(id),

  -- One line per day within a request. No cross-request uniqueness on (employee_id, leave_date):
  -- two different headers (different leave_type_id) may each hold a line on the same date —
  -- overlap is checked at approval time, not enforced here.
  UNIQUE (leave_request_id, leave_date)
);

CREATE INDEX idx_leave_lines_request  ON ess_leave_request_lines(leave_request_id);
CREATE INDEX idx_leave_lines_emp_date ON ess_leave_request_lines(employee_id, leave_date);
-- Speeds both the attendance lookup above and the approval-time overlap check (only lines
-- belonging to PENDING/APPROVED headers are relevant — filtered at query time, since that
-- status lives on the parent ess_leave_requests row, not on this table).
```

### 3.3 Leave Balances: `leave_balances`

```sql
-- Deduction happens at approval time (moves to days_pending), not at date_from, to prevent
-- over-booking (§5.3). Balances stay day-denominated: each ess_leave_request_lines.hours_requested
-- is converted to a day-fraction (hours ÷ that date's scheduled shift hours) and summed into
-- days_used / days_pending.
CREATE TABLE leave_balances (
  id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id     UUID         NOT NULL REFERENCES employees(id),
  leave_type_id   UUID         NOT NULL REFERENCES tbl_leave_type(id),
  year            INTEGER      NOT NULL,

  -- Entitlement
  entitled_days   NUMERIC(5,1) NOT NULL DEFAULT 0,  -- accrues monthly from the applicable tier's annual amount ÷ 12
  carried_over    NUMERIC(5,1) NOT NULL DEFAULT 0,  -- max 6 days from prior year, forfeits 31 March
  total_available NUMERIC(5,1) GENERATED ALWAYS AS (entitled_days + carried_over) STORED,

  -- Usage
  days_used       NUMERIC(5,1) NOT NULL DEFAULT 0,
  days_pending    NUMERIC(5,1) NOT NULL DEFAULT 0,  -- approved but not yet past date_from
  days_remaining  NUMERIC(5,1) GENERATED ALWAYS AS (entitled_days + carried_over - days_used - days_pending) STORED,

  -- Accrual tracking
  last_accrual_month VARCHAR(7),

  updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  tenant_id       UUID         NOT NULL REFERENCES tenants(id),
  UNIQUE (employee_id, leave_type_id, year)
);
```

### 3.4 Notifications: `ess_notifications`

```sql
CREATE TABLE ess_notifications (
  id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id     UUID         NOT NULL REFERENCES employees(id),
  type            VARCHAR(40)  NOT NULL,
  -- LEAVE_APPROVED | LEAVE_REJECTED | PAYSLIP_READY | CERT_EXPIRING | SHIFT_CHANGED | ANOMALY_FLAGGED
  title           VARCHAR(120) NOT NULL,
  body            TEXT         NOT NULL,
  link            TEXT,                    -- deep link in ESS app
  is_read         BOOLEAN      NOT NULL DEFAULT FALSE,
  read_at         TIMESTAMPTZ,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  tenant_id       UUID         NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_notif_employee   ON ess_notifications(employee_id, is_read, created_at DESC);
```

### 3.5 Profile Edit Requests: `profile_edit_requests`

```sql
-- Employee-initiated contact detail changes (HR must approve before applying to MOD-01)
CREATE TABLE profile_edit_requests (
  id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id     UUID         NOT NULL REFERENCES employees(id),
  field_name      VARCHAR(40)  NOT NULL,   -- mobile_primary | personal_email | emergency_contact_*
  current_value   TEXT         NOT NULL,
  requested_value TEXT         NOT NULL,
  reason          TEXT,
  status          VARCHAR(20)  NOT NULL DEFAULT 'PENDING'
                  CHECK (status IN ('PENDING','APPROVED','REJECTED')),
  reviewed_by     UUID         REFERENCES users(id),
  reviewed_at     TIMESTAMPTZ,
  rejection_note  TEXT,
  applied_at      TIMESTAMPTZ,             -- when change was pushed to MOD-01
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  tenant_id       UUID         NOT NULL REFERENCES tenants(id)
);
```

---

## 4. API CONTRACT

### 4.1 Base URL
```
/api/v1/ess
```
> All ESS endpoints use `me` to refer to the authenticated employee — no :employeeId in URLs (prevents IDOR).

### 4.2 Endpoints

| Method | Path | Description | Auth |
|---|---|---|---|
| `GET` | `/me/dashboard` | My dashboard summary | EMPLOYEE |
| `GET` | `/me/schedule` | My roster (date range from MOD-02) | EMPLOYEE |
| `GET` | `/me/attendance` | My monthly attendance matrix | EMPLOYEE |
| `GET` | `/me/payslips` | My payslip list | EMPLOYEE |
| `GET` | `/me/payslips/:period` | My payslip detail | EMPLOYEE |
| `GET` | `/me/payslips/:period/pdf` | Download payslip PDF | EMPLOYEE |
| `GET` | `/me/leave/balance` | My leave balance all types | EMPLOYEE |
| `GET` | `/me/leave/history` | My leave request history | EMPLOYEE |
| `POST` | `/me/leave` | Submit leave application | EMPLOYEE |
| `DELETE` | `/me/leave/:id` | Cancel pending leave request | EMPLOYEE |
| `GET` | `/me/certs` | My certificate status | EMPLOYEE |
| `GET` | `/me/profile` | My profile (read-only) | EMPLOYEE |
| `POST` | `/me/profile/edit-request` | Request contact detail change | EMPLOYEE |
| `GET` | `/me/notifications` | My notifications | EMPLOYEE |
| `PATCH` | `/me/notifications/:id/read` | Mark notification read | EMPLOYEE |
| `POST` | `/me/swaps` | Request shift swap | EMPLOYEE |
| `POST` | `/me/swaps/:id/accept` | Accept swap from colleague | EMPLOYEE |
| `GET` | `/team/leave-queue` | Pending leave requests (own team) | SUPERVISOR |
| `POST` | `/team/leave/:id/approve` | Approve leave request | SUPERVISOR |
| `POST` | `/team/leave/:id/reject` | Reject leave request | SUPERVISOR |
| `GET` | `/team/attendance` | Team attendance summary | SUPERVISOR |
| `GET` | `/team/schedule` | Team roster (read-only) | SUPERVISOR |

### 4.3 Response Shape: `GET /me/dashboard`

```json
{
  "employee": {
    "emp_code": "EMP-00412",
    "full_name": "Budi Wicaksono",
    "position": "Welder Senior",
    "department": "Fabrication",
    "photo_url": "https://cdn.example.com/photos/EMP-00412.jpg"
  },
  "today": {
    "shift": { "code": "A1", "start": "06:00", "end": "14:00" },
    "clock_in": "06:02",
    "clock_out": null,
    "status": "HADIR"
  },
  "leave_balance": {
    "annual": { "available": 8.5, "pending": 0, "total_entitled": 12 },
    "sick": { "available": "unlimited" }
  },
  "latest_payslip": {
    "period": "2026-06",
    "net_pay": 6148685,
    "status": "PUBLISHED"
  },
  "notifications": [
    { "id": "uuid", "type": "PAYSLIP_READY", "title": "Slip Gaji Juni 2026 tersedia", "is_read": false }
  ],
  "cert_alerts": [
    { "cert_type": "AWS D1.1 Welding", "expiry_date": "2026-08-01", "days_remaining": 8 }
  ]
}
```

---

## 5. BUSINESS RULES

### 5.1 Leave Request Validation
1. Employee must have sufficient balance (checked against `leave_balances`)
2. Leave dates cannot overlap with existing approved leave
3. Leave dates cannot be in the past (for ANNUAL/EMERGENCY; SICK can be backdated up to 2 days)
4. Annual leave requires minimum 3 working days advance notice (configurable)
5. SICK leave ≥ 3 days requires doctor's note attachment before approval
6. Maternity/Paternity leave requires supporting document (birth certificate or pregnancy letter)

### 5.2 Leave Approval Flow
1. Employee submits via ESS → `status = PENDING`
2. Supervisor receives notification → approve or reject
3. On approval:
   - `status = APPROVED`
   - Balance deducted in `leave_balances` (`days_pending` → `days_used` when date_from passes)
   - Event `LEAVE_APPROVED` published → MOD-03 updates attendance matrix
   - Event `LEAVE_APPROVED` published → MOD-02 marks roster entry
4. On rejection: employee notified with reason; no balance impact

### 5.3 Leave Balance Accrual
- Monthly cron (1st of month) increments `entitled_days` by 1.0 for all employees with tenure ≥ 12 months
- Annual carryover cron (1st April): moves unused annual days (max 6) to `carried_over` for new year; zeroes old year balance
- Balance deduction happens at leave approval (not at date_from) to prevent over-booking

### 5.4 Profile Edit Request
- Employee can request changes to: mobile_primary, personal_email, emergency_contact_name, emergency_contact_mobile
- Request goes to HR_ADMIN for approval (not supervisor — PII sensitivity)
- On approval, change is applied to MOD-01 `employees` table via event
- Changes to national_id, bank account, grade, salary — not permitted via ESS self-service

### 5.5 Notification Delivery
- In-app notifications: stored in `ess_notifications`, shown in notification bell
- Push notifications: via Firebase (mobile) or browser push (web)
- Email fallback: if push token not registered
- Notification types trigger: PAYSLIP_READY, LEAVE_APPROVED, LEAVE_REJECTED, CERT_EXPIRING, SHIFT_CHANGED, ANOMALY_FLAGGED

---

## 6. SCREEN WIREFRAMES

### 6.1 Screen: My Dashboard

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│  🖼 BUDI WICAKSONO · EMP-00412 · Welder Senior · Fabrication        🔔 1 notification  │
│  Hari ini: Shift A1 (06:00–14:00) · Masuk: 06:02  ✅ Hadir          Jum, 24 Jul 2026  │
├──────────────────┬──────────────────┬────────────────────────────────────────────────────┤
│  SISA CUTI        │  SLIP GAJI       │  NOTIFIKASI                                       │
│  Tahunan:  8.5 hr │  Juni 2026       │  🔔 Slip Gaji Juli tersedia — Rp 6.148.685       │
│  Sakit:    ∞      │  Rp 6.148.685    │  ⚠ Sertifikat AWS D1.1 — 8 hari lagi kadaluarsa │
│  [+ Ajukan Cuti]  │  [Lihat Payslip] │  [Lihat Semua]                                   │
├──────────────────┴──────────────────┴────────────────────────────────────────────────────┤
│  JADWAL MINGGU INI                   │  KEHADIRAN BULAN INI                              │
│  Mon 21  [A1] 06:00–14:00           │  ████████████████████░░ 22 / 23 hari hadir       │
│  Tue 22  [A1] 06:00–14:00           │  0 Alpha · 0 Late · 0 Sakit                      │
│  Wed 23  [A1] 06:00–14:00           │  Lembur:  4.0 jam                                │
│  Thu 24  [A1] 06:00–14:00 ← Hari ini│  [Lihat Detail Kehadiran]                        │
│  Fri 25  [A1] 06:00–14:00 (planned) │                                                   │
│  Sat 26  [OFF]                       │                                                   │
│  Sun 27  [A1] (planned)             │                                                   │
│  [Tukar Shift]                       │                                                   │
└──────────────────────────────────────┴────────────────────────────────────────────────────┘
```

### 6.2 Screen: Leave Application

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│  AJUKAN CUTI                                                        [Simpan] [Batal]    │
├──────────────────────────────────────────────────────────────────────────────────────────┤
│  SALDO CUTI                                                                              │
│  Cuti Tahunan  8.5 hari tersisa (dari 12)   │  Cuti Sakit  Tidak terbatas              │
│  Cuti Khusus   2.0 hari tersisa             │                                           │
├──────────────────────────────────────────────────────────────────────────────────────────┤
│  FORM PENGAJUAN CUTI                                                                     │
│  Jenis Cuti *      [Cuti Tahunan ▾]                                                     │
│  Tanggal Mulai *   [04 Agustus 2026]                                                    │
│  Tanggal Selesai * [08 Agustus 2026]     →  5 hari kerja · Sisa: 3.5 hari              │
│  Alasan            [Liburan keluarga ke Bali                              ]             │
│  Lampiran          [Tidak diperlukan untuk Cuti Tahunan]                                │
│                                                                                          │
│  JADWAL MINGGU TERSEBUT                                                                  │
│  Sel 04: [A1]  •  Rab 05: [A1]  •  Kam 06: [A1]  •  Jum 07: [A1]  •  Sab 08: [OFF]   │
│  ✅ Tidak ada konflik jadwal                                                             │
│                                                                                          │
│  Persetujuan oleh: Hendra Kusuma (Kepala Dept)  · Estimasi proses: 1–2 hari kerja      │
│                                              [Ajukan Cuti →]  [Simpan Draft]            │
└──────────────────────────────────────────────────────────────────────────────────────────┘
```

### 6.3 Screen: My Payslips

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│  SLIP GAJI SAYA · Budi Wicaksono (EMP-00412)                                            │
├──────────────┬──────────────────┬──────────────────┬──────────────┬──────────────────────┤
│  PERIODE     │  GAJI KOTOR      │  POTONGAN        │  GAJI BERSIH │  AKSI                │
├──────────────┼──────────────────┼──────────────────┼──────────────┼──────────────────────┤
│  Juli 2026   │  Rp 6.474.770    │  Rp 326.085      │  Rp 6.148.685│  [👁 Lihat] [📥 PDF] │
│  Juni 2026   │  Rp 6.474.770    │  Rp 326.085      │  Rp 6.148.685│  [👁 Lihat] [📥 PDF] │
│  Mei 2026    │  Rp 6.199.770    │  Rp 316.175      │  Rp 5.883.595│  [👁 Lihat] [📥 PDF] │
│  Apr 2026    │  Rp 6.199.770    │  Rp 316.175      │  Rp 5.883.595│  [👁 Lihat] [📥 PDF] │
│  Mar 2026    │  Rp 5.624.500    │  Rp 302.280      │  Rp 5.322.220│  [👁 Lihat] [📥 PDF] │
├──────────────┴──────────────────┴──────────────────┴──────────────┴──────────────────────┤
│  Menampilkan 5 dari 64 slip gaji tersedia  [< 1 2 3 … 6 >]                              │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

### 6.4 Screen: My Profile

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│  PROFIL SAYA                                          [Ajukan Perubahan Kontak]         │
├──────────────────────────────────────────────────────────────────────────────────────────┤
│  🖼 Budi Wicaksono                  │  INFO PEKERJAAN                                   │
│  EMP-00412 · Shift A1               │  Jabatan       Welder Senior                     │
│  ● Active · PKWTT                   │  Departemen    Fabrication                        │
│  Bergabung: 15 Maret 2019 (6th 4bln)│  Grade         3                                 │
│                                     │  Shift         A1 (06:00–14:00)                  │
│  INFO PRIBADI                       │  Atasan        Hendra Kusuma                     │
│  Nama Lengkap   Budi Wicaksono      │                                                   │
│  Tgl Lahir      15 Maret 1986       │  KONTAK  [✏ Ajukan perubahan]                   │
│  Jenis Kelamin  Laki-laki           │  HP Kerja      +62-812-3456-7890                 │
│  Status Kawin   Kawin (K/2)         │  Email Pribadi budi.w86@gmail.com                │
│  PTKP           K/2                 │  Kontak Darurat Sari W. (Istri) +62-857-9999-1234│
│                                     │                                                   │
│  BPJS & BANK    (read-only)         │  SERTIFIKAT                                       │
│  BPJSTK         13000000412XX       │  K3 Umum       ✅ Berlaku s/d Jan 2026            │
│  BPJSKES        00012345678XX       │  AWS D1.1      ⚠ Kadaluarsa 1 Agt 2026 (8 hr)  │
│  Bank           BRI ···· 7890       │  [Lihat Semua Sertifikat]                        │
└──────────────────────────────────────┴────────────────────────────────────────────────────┘
```

---

## 7. INTEGRATION CONTRACTS

### Outbound Events

```
Event: LEAVE_REQUESTED
Payload: { employee_id, leave_type, date_from, date_to, days_requested, reason }
Consumed by: MOD-03 (add to leave queue for supervisor processing)
             MOD-02 (soft-mark roster dates as pending-leave)

Event: LEAVE_CANCELLED
Payload: { employee_id, leave_request_id, date_from, date_to }
Consumed by: MOD-03 (remove from leave queue), MOD-02 (restore roster entries)

Event: PROFILE_EDIT_APPROVED
Payload: { employee_id, field_name, new_value }
Consumed by: MOD-01 (apply change to employees table)

Event: SHIFT_SWAP_REQUESTED (relays from MOD-02)
Payload: { requester_id, target_id, requester_date, target_date }
Consumed by: MOD-02 (create shift_swap_request record)
```

### Inbound Events (Consumed)

```
Event: PAYSLIP_PUBLISHED (MOD-04)    → Create PAYSLIP_READY notification
Event: LEAVE_APPROVED (MOD-03)       → Update leave balance; notify employee
Event: LEAVE_REJECTED (MOD-03)       → Notify employee with rejection reason
Event: CERT_EXPIRING (MOD-05)        → Create CERT_EXPIRING notification
Event: ANOMALY_CREATED (MOD-03)      → Create ANOMALY_FLAGGED notification
Event: SHIFT_SWAPPED (MOD-02)        → Create SHIFT_CHANGED notification for both employees
```

---

## 8. SECURITY & COMPLIANCE CHECKLIST

- [ ] All ESS API endpoints use `/me/` — employee can only access own records (no :id param to prevent IDOR)
- [ ] Payslip PDF download uses pre-signed URL with 60-second expiry
- [ ] Bank account and full NPWP numbers masked in ESS — employee sees last 4 digits only
- [ ] Profile edit requests go to HR_ADMIN (not supervisor) — PII sensitivity
- [ ] Leave requests cannot be modified after supervisor approval
- [ ] Mobile app uses certificate pinning and biometric unlock (Touch/Face ID)
- [ ] Session tokens expire in 8 hours for EMPLOYEE role (shift duration)
- [ ] Supervisor cannot view payslip amounts of team members — only attendance and leave
- [ ] All push notification content is non-sensitive (no salary figures in push body)
- [ ] PDPA / UU PDP right: employee can download own data archive via ESS (GDPR-equivalent request)

---

## 9. DEVELOPMENT CHECKLIST

- [ ] DB migrations: ess_leave_requests, leave_balances, ess_notifications, profile_edit_requests
- [ ] Leave balance accrual cron (1st of month)
- [ ] Annual carryover cron (1st April)
- [ ] Leave request validation engine (balance, overlap, advance notice, document requirement)
- [ ] Leave approval state machine
- [ ] Notification dispatch service (in-app + push + email fallback)
- [ ] Profile edit request workflow (ESS → HR_ADMIN → MOD-01)
- [ ] API: all /me/ endpoints with strict employee-scoped access
- [ ] API: supervisor /team/ endpoints with team-scoped access
- [ ] IDOR guard: middleware that verifies JWT employee_id matches requested resource
- [ ] Event publisher: LEAVE_REQUESTED, LEAVE_CANCELLED, PROFILE_EDIT_APPROVED
- [ ] Event consumer: PAYSLIP_PUBLISHED, LEAVE_APPROVED, LEAVE_REJECTED, CERT_EXPIRING, ANOMALY_CREATED, SHIFT_SWAPPED
- [ ] Frontend: Mobile-responsive employee dashboard (Bahasa Indonesia UI strings)
- [ ] Frontend: Leave application form with balance check, calendar conflict view
- [ ] Frontend: Payslip list and detail with PDF download
- [ ] Frontend: Supervisor team leave queue (approve/reject)
- [ ] Push notification integration (Firebase Cloud Messaging)
- [ ] Tests: IDOR prevention (employee A cannot access employee B's data)
- [ ] Tests: Leave balance validation (insufficient balance, overlap, past-date)
- [ ] Tests: Supervisor scope isolation (cannot approve outside own team)
- [ ] Tests: Leave carryover calculation accuracy

---

*MOD-07 · Employee Self-Service · Blueprint v1.0 · Factory HRMS*  
*Prev: ← [MOD-06_Analytics.md] · Next: None (terminal module)*  
*Root: ← [MOD-01_HRM_Workforce.md]*
