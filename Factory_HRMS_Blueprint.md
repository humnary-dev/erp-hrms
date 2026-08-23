# 🏭 Factory HRMS — Enterprise Design Blueprint
**System:** Manufacturing-Grade Human Resource Management System  
**Scale:** 500–2,000 Workers · Multi-Plant · Multi-Shift  
**Version:** 1.0 · Generated per Master Prompt Specification

---

## DELIVERABLE 1 — INFORMATION ARCHITECTURE

### 3-Level Hierarchical Navigation Tree

- 👥 **WORKFORCE** `[Alt+1]` · Roles: HR_ADMIN, HR_OFFICER
  - Employee Registry
    - All Employees (Master List)
    - Add New Worker
    - Bulk Import (CSV/Excel)
    - Duplicate Detection Queue
    - Terminated / Archive
  - Worker Profile
    - Personal & PII Details
    - Position & Assignment History
    - Compensation Record
    - Document Vault
    - Biometric Enrollment Status
  - Org Structure
    - Department Tree
    - Plant / Cost Center Map
    - Reporting Line Editor
    - Headcount vs. Authorized Positions

- 📅 **SHIFT & ROSTER** `[Alt+2]` · Roles: OPERATIONS_MANAGER, SUPERVISOR, HR_ADMIN
  - Roster Builder
    - 4-Week Roster Grid
    - Auto-Roster Generator
    - Constraint Violation Report
    - Copy Previous Week
  - Shift Patterns
    - Pattern Library (Fixed / Rotating / Panama / Continental)
    - Public Holiday Calendar
    - Shift Code Manager (A1, B2, SICK, OFF, OT…)
  - Swap & Requests
    - Pending Swap Requests
    - Shift-Fill Broadcast Queue
    - Approved Swaps History
    - On-Call Standby List

- ⏱ **TIME & ATTENDANCE** `[Alt+3]` · Roles: HR_ADMIN, PAYROLL_MANAGER, SUPERVISOR
  - Live Punch Monitor
    - Real-Time Dashboard (Green/Amber/Red per worker)
    - Kiosk Status Panel
    - Biometric Device Health
  - Timecard Management
    - Daily Timecard View
    - Weekly Timecard Lock & Approve
    - End-of-Month Batch Processing
    - Payroll Export Handoff
  - Anomaly Workbench
    - Open Anomaly Queue
    - Bulk Resolution Center
    - Override Audit Log
    - Buddy Punch Alerts
  - Reports
    - Daily Attendance Summary
    - Absenteeism Rate by Dept
    - Overtime Accumulation Report
    - Shift Coverage Analysis

- 💰 **PAYROLL** `[Alt+4]` · Roles: PAYROLL_MANAGER, CFO, HR_ADMIN (read-only)
  - Payroll Runs
    - Active Run Dashboard
    - New Pay Run Setup
    - Historical Runs Archive
    - Mid-Cycle Adjustment Queue
  - Pay Configuration
    - Pay Grade & Scale Matrix
    - Shift Differential Rates
    - Piece-Rate / Incentive Tables
    - Allowance & Deduction Rules
    - Tax Jurisdiction Settings
  - Processing
    - Calculation Engine Monitor
    - Anomaly Resolution Panel
    - Control Totals Reconciliation
    - CFO Approval Gate
  - Outputs
    - Payslip Generator & Preview
    - Bank Transfer File Builder (NACHA/SEPA/SWIFT)
    - Statutory Filing Packs
    - GL Journal Export

- 🛡 **COMPLIANCE** `[Alt+5]` · Roles: SAFETY_OFFICER, HR_ADMIN, SUPERVISOR
  - Certification Tracker
    - All Certifications (Heat Map View)
    - Expiry Timeline Dashboard
    - Renewal Workflow Queue
    - Hard-Locked Workers (Expired Certs)
  - PPE Management
    - PPE Kit Assignments
    - Inspection Log
    - Replacement Schedule
    - Cost per Employee
  - Incident Register
    - Log New Incident / Near Miss
    - Open Investigations
    - OSHA 300 Log
    - Corrective Action Tracker
  - Training Coordination
    - Enrollment Requests
    - Training Calendar
    - Completion Records
    - Provider Directory

- 📊 **ANALYTICS** `[Alt+6]` · Roles: PLANT_MANAGER, CFO, HR_ADMIN
  - Labor Cost
    - Cost per Unit Produced
    - Cost per Line / Dept / Shift
    - Overtime Cost Trend
    - Budget vs. Actual Variance
  - Workforce Metrics
    - Headcount Trend
    - Turnover Rate by Department
    - Absenteeism Rate
    - Temp-to-Permanent Conversion
  - Production Integration
    - Labor Efficiency Ratio (Units ÷ Labor Hours)
    - Line Performance vs. Cost
    - Shift Comparison Analysis
  - Reports Hub
    - Management Scorecard (1-Page)
    - HR Detail Drill-Down
    - Payroll Reconciliation Report
    - Statutory / Regulatory Pack

- 📱 **SELF-SERVICE (ESS)** `[Alt+7]` · Roles: WORKER, SUPERVISOR
  - Worker Portal
    - My Payslips
    - My Leave Balances & Requests
    - My Shift Schedule (14 Days)
    - My Certifications & Expiry
    - My Documents
  - Leave Management
    - Apply for Leave
    - Leave Request History
    - Team Calendar (Supervisor)
  - Supervisor Dashboard
    - Team Attendance Status
    - Pending Approvals
    - Shift-Fill Alerts
    - Manual Punch Correction
  - Grievance
    - Raise New Grievance
    - Grievance Status Tracker

- ⚙ **ADMIN & SETTINGS** `[Alt+8]` · Roles: SYSTEM_ADMIN
  - System Configuration
    - Plant & Site Management
    - Cost Center Hierarchy
    - Multi-Tenant Settings
  - Access Control
    - Role Definitions
    - User-Role Assignments
    - Permission Matrix Editor
    - Active Directory / SSO Integration
  - Audit & Compliance
    - Global Audit Trail Viewer
    - Data Retention Policies
    - GDPR / Data Subject Requests
    - Change Log by Entity
  - Integrations
    - Biometric Device API Manager
    - ERP / GL Connector (SAP / Oracle)
    - Production MES Feed Config
    - WhatsApp Bot Settings

---

## DELIVERABLE 2 — GLOBAL LAYOUT WIREFRAME

```
╔══════════════════════════════════════════════════════════════════════════════════════════════════════════════════╗
║  TOP GLOBAL UTILITY BAR (h:32px · bg:#0F172A)                                                                   ║
║  [🏭 FactoryHR]  [▾ PLANT: Pune Unit-2 ▾]    [🔍 Search workers, shifts, pay runs…  Ctrl+K]    [🔔 7]  [⏱ 09:41:22 IST]  [👤 Priya Nair · PAYROLL_MGR ▾] ║
╠══════════╦═══════════════════════════════════════════════════════════════════════════╦═══════════════════════════╣
║ LEFT NAV ║  CENTER MAIN WORKVIEW (fluid width)                                      ║  RIGHT INSPECTOR (320px)  ║
║ (240px)  ║                                                                           ║  [slides in on row select]║
║          ║  ┌─ BREADCRUMB ──────────────────────────────────────────────────────┐   ║                           ║
║ [👥] WF  ║  │  Shift & Roster › Roster Builder › 4-Week Grid · Pune Unit-2     │   ║  ╔═══════════════════════╗ ║
║          ║  └────────────────────────────────────────────────────────────────────┘   ║  ║ WORKER DETAIL         ║ ║
║ [📅] SHF ║                                                                           ║  ║ ───────────────────── ║ ║
║ ← ACTIVE ║  ┌─ PAGE HEADER ──────────────────────────────────────────────────────┐  ║  ║ 🪪 EMP-00847          ║ ║
║          ║  │  Roster: Week 29–32 (Jul 14 – Aug 10 2026)  [◀ Prev] [▶ Next]     │  ║  ║ Ramesh Thorat         ║ ║
║ [⏱] T&A  ║  │  [View: Week | 4-Wk | Quarter]  [+ Add Worker]  [⚡ Auto-Roster]  │  ║  ║ Assembly Line 3       ║ ║
║          ║  │  [📤 Export]  [🔍 Filter: Dept ▾] [Shift ▾] [Line ▾]             │  ║  ║ B-Shift · Grade: L3   ║ ║
║ [💰] PAY ║  └────────────────────────────────────────────────────────────────────┘  ║  ║                       ║ ║
║          ║                                                                           ║  ║ STATUS: ● Active      ║ ║
║ [🛡] COM ║  ┌─ ROSTER GRID ─────────────────────────────────────────────────────┐  ║  ║                       ║ ║
║          ║  │  [Worker legend] [Shift code legend] [⚠ Conflicts: 3]             │  ║  ║ ─ SHIFT (This Week) ─ ║ ║
║ [📊] ANA ║  │                                                                    │  ║  ║ Mon  B2  14:00–22:00  ║ ║
║          ║  │  WORKER NAME   │ DEPT     │ 14 │ 15 │ 16 │ 17 │ 18 │ 19 │ 20 │   │  ║  ║ Tue  B2  14:00–22:00  ║ ║
║ [📱] ESS ║  │  ─────────────┼──────────┼────┼────┼────┼────┼────┼────┼────┼   │  ║  ║ Wed  OFF ─────────    ║ ║
║          ║  │  Ramesh Thorat │ Asm Ln3  │ B2 │ B2 │OFF │ B2 │ B2 │ B2 │OFF │   │  ║  ║ Thu  B2  14:00–22:00  ║ ║
║          ║  │  Sunita Patil  │ Stamping │ A1 │ A1 │ A1 │OFF │ A1 │ A1 │⚠OT│   │  ║  ║ Fri  B2  14:00–22:00  ║ ║
║          ║  │  Ganesh Mane   │ Welding  │ C3 │ C3 │ C3 │ C3 │OFF │ C3 │ C3 │   │  ║  ║                       ║ ║
║          ║  │  Deepika Rao   │ QC Insp  │OFF │ A1 │ A1 │ A1 │ A1 │OFF │⚠  │   │  ║  ║ ─ QUICK ACTIONS ───── ║ ║
║ ──────── ║  │  Kavya Sharma  │ Paint Sh │ B2 │ B2 │ B2 │ B2 │OFF │ B2 │ B2 │   │  ║  ║ [✏ Edit Shift]        ║ ║
║          ║  │  ─────────────┼──────────┼────┼────┼────┼────┼────┼────┼────┼   │  ║  ║ [📋 View Full Profile] ║ ║
║ [⚙] ADM  ║  │  COVERAGE    │ Required │ 48 │ 48 │ 32 │ 48 │ 48 │ 48 │ 32 │   │  ║  ║ [🔄 Initiate Swap]    ║ ║
║ [?] HELP ║  │              │ Actual   │ 47 │ 48 │ 31 │ 47 │ 48 │ 46 │⚠29│   │  ║  ║ [📤 Export Worker]    ║ ║
║ [⌨] KEYS ║  │              │ Coverage │ 98%│100%│ 97%│ 98%│100%│ 96%│⚠91%│  │  ║  ║                       ║ ║
║          ║  └────────────────────────────────────────────────────────────────────┘  ║  ║ ─ CERT STATUS ──────── ║ ║
║          ║                                                                           ║  ║ ✅ Forklift  Valid     ║ ║
║          ║  ┌─ STATUS BAR ──────────────────────────────────────────────────────┐   ║  ║ ⚠ Fire Warden 18d left ║ ║
║          ║  │  Showing 142 workers · 3 conflicts · Last saved 09:38:14          │   ║  ║ ✅ First Aid  Valid     ║ ║
║          ║  └────────────────────────────────────────────────────────────────────┘   ║  ╚═══════════════════════╝ ║
╚══════════╩═══════════════════════════════════════════════════════════════════════════╩═══════════════════════════╝
```

**Layout Specifications:**
- Top Bar: `h:32px` · `bg:#0F172A` · `color:#F8FAFC` · fixed, never scrolls
- Left Sidebar: `w:240px` (expanded) / `w:56px` (icon-only collapsed, toggled via `[` key) · `bg:#1E293B`
- Right Inspector: `w:320px` · slides in from right on row selection, `X` to close, `Esc` to dismiss
- Main Workview: fluid, fills `calc(100vw - 240px - 320px)` when inspector open; scrollable vertically
- Bottom Status Bar: `h:24px` · `bg:#0F172A` · `font-size:11px` · shows record count, sync state, last save

---

## DELIVERABLE 3 — HIGH-DENSITY SCREEN WIREFRAMES

### Screen A: Shift Roster Grid (Operations Manager View)

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│  SHIFT ROSTER — PUNE UNIT-2 · WEEK 29 (Jul 14–20, 2026)                                     [◀ Prev] [▶ Next]  │
│  [View: ○ Week  ● 4-Week  ○ Quarter]  [Dept: All ▾] [Line: All ▾] [Shift: All ▾]  [⚡ Auto-Roster] [📤 Export] │
│  [☐ Select All]  [+ Assign Shift]  [⚠ Show Conflicts Only]  [👁 Absence Overlay: ON]  [🖨 Print Roster]        │
├──────────────────────────┬──────┬─────────────────────────────────────────────────────────────────────┬─────────┤
│  WORKER                  │ DEPT │  MON 14 │ TUE 15 │ WED 16 │ THU 17 │ FRI 18 │ SAT 19 │ SUN 20  │ TOTAL   │
│                          │      │  (Req:48)│ (Req:48)│(Req:32)│(Req:48)│(Req:48)│(Req:48)│(Req:32) │ HRS     │
├──────────────────────────┼──────┼─────────┼─────────┼─────────┼─────────┼─────────┼─────────┼─────────┼─────────┤
│ ☐ EMP-00412 Ramesh Thorat│ ASM3 │  B2      │  B2     │  OFF    │  B2     │  B2     │  B2     │  OFF    │  40h    │
│ ☐ EMP-00187 Sunita Patil │ STMP │  A1      │  A1     │  A1     │  OFF    │  A1     │  A1     │ ⚡OT-A1 │  48h⚠  │
│ ☐ EMP-00563 Ganesh Mane  │ WELD │  C3      │  C3     │  C3     │  C3     │  OFF    │  C3     │  C3     │  42h    │
│ ☐ EMP-00298 Deepika Rao  │ QCIN │  OFF     │  A1     │  A1     │  A1     │  A1     │  OFF    │  ⚠      │  32h    │
│ ☐ EMP-00731 Kavya Sharma │ PNTS │  B2      │  B2     │  B2     │  B2     │  OFF    │  B2     │  B2     │  42h    │
│ ☐ EMP-00845 Arjun Desai  │ ASM1 │  A1      │  A1     │  OFF    │  A1     │  A1     │  ⚠A1+C3│  OFF    │  40h⚠  │
│ ☐ EMP-00619 Meera Kulkar │ PACK │  C3      │  OFF    │  C3     │  C3     │  C3     │  C3     │  C3     │  42h    │
│ ☐ EMP-00954 Vivek Jadhav │ WELD │  A1      │  A1     │  A1     │  A1     │  ✗      │  A1     │  OFF    │  40h✗  │
│ ☐ EMP-00377 Priya Kamble │ STMP │  SICK    │  SICK   │  SICK   │  B2     │  B2     │  OFF    │  B2     │  24h    │
│ ☐ EMP-01102 Sanjay Wagh  │ ASM2 │  B2      │  B2     │  OFF    │  B2     │  B2     │  B2     │  B2     │  48h    │
│ ☐ EMP-00488 Lalita More  │ PNTS │  A1      │  OFF    │  A1     │  A1     │  A1     │  A1     │  OFF    │  40h    │
│ ☐ EMP-00723 Rajesh Pawar │ WELD │  C3      │  C3     │  C3     │  OFF    │  C3     │  C3     │  ⚡OT   │  48h⚠  │
├──────────────────────────┼──────┼─────────┼─────────┼─────────┼─────────┼─────────┼─────────┼─────────┼─────────┤
│  COVERAGE SUMMARY        │      │         │         │         │         │         │         │         │         │
│  ─ Required Headcount    │      │   48    │   48    │   32    │   48    │   48    │   48    │   32    │         │
│  ─ Scheduled Actual      │      │   47    │   48    │   31    │   47    │   48    │   46    │⚠  29    │         │
│  ─ Coverage %            │      │  98%    │ 100%    │  97%    │  98%    │ 100%    │  96%    │ ⚠ 91%   │         │
│  ─ Overtime Count        │      │    0    │    0    │    0    │    0    │    0    │    2    │    1    │         │
├──────────────────────────┴──────┴─────────┴─────────┴─────────┴─────────┴─────────┴─────────┴─────────┴─────────┤
│  SHIFT CODE LEGEND:  🟦 A1=Day(06:00–14:00)  🟨 B2=Swing(14:00–22:00)  🟥 C3=Night(22:00–06:00)              │
│                      ⬜ OFF=Rest Day  🟫 SICK=Sick Leave  🟧 OT=Overtime  ⚡=OT Alert  ⚠=Conflict  ✗=Rest Viol.│
│  CONFLICTS (3):  ⚠ Arjun Desai Sat-19: double-booked A1+C3 · ⚠ Sunita Patil: 7th consecutive day             │
│                  ✗ Vivek Jadhav Fri-18: <11h rest gap after Thu night shift                                     │
└──────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

### Screen B: Payroll Run Processing Dashboard

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│  PAYROLL RUN · PAY PERIOD: Jul 1–31, 2026 · PLANT: Pune Unit-2 · RUN ID: PR-2026-07-PU2                       │
│  STATUS: 🟡 ANOMALY REVIEW  │  Employees in Run: 1,247  │  Initiated: Priya Nair · Jul 22, 09:15               │
│  [🔒 Lock Run]  [📄 Generate Payslips]  [🏦 Export Bank File]  [✅ Submit for Approval]  [↩ Void Run]         │
├──────────────────┬───────────────────┬───────────────────┬───────────────────┬───────────────────┬──────────────┤
│  GROSS PAY       │  TOTAL DEDUCTIONS │  NET PAY          │  TAX LIABILITY    │  UNION DUES       │ OT COST      │
│  $ 3,526,500     │  $ 913,500        │  $ 2,613,000      │  $ 567,900        │  $ 72,900         │ $ 153,700    │
│  ▲ +2.3% vs Jun  │  ▲ +1.8% vs Jun   │  ▲ +2.5% vs Jun   │  ▲ +2.1% vs Jun   │  = 0.0% vs Jun    │ ▲ +11.2% ⚠  │
│  Budget: $3.48M  │  Budget: $891.7K  │  Budget: $2.59M   │  Budget: $556.7K  │  Budget: $72.8K   │ Budget: $133.3K│
│  Var: +1.2% ⚠    │  Var: +2.4% ⚠     │  Var: +0.8%       │  Var: +2.0% ⚠     │  Var: 0.0% ✅     │ Var: +15.3%⚠│
├──────────────────┴───────────────────┴───────────────────┴───────────────────┴───────────────────┴──────────────┤
│  ⚠ ANOMALY PANEL — 23 Records Flagged for Review                              [Resolve All] [Export Anomalies] │
│  ─────────────────────────────────────────────────────────────────────────────────────────────────────────────── │
│  EMP-00187 Sunita Patil   │ STMP │ Net Pay: $ –70 (NEGATIVE) │ Excess deduction – uniform recovery ▸ REVIEW  │
│  EMP-01089 Nitin Bhosale  │ WELD │ Gross variance: +31.4% vs Jun │ Piece-rate data not received       ▸ REVIEW  │
│  EMP-00298 Deepika Rao    │ QCIN │ Missing punch: 3 days        │ Timecards not approved              ▸ REVIEW  │
│  EMP-00954 Vivek Jadhav   │ WELD │ OT hours: 38h (exceeds 20h cap)│ Supervisor override required      ▸ REVIEW  │
├──────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│  MASTER EMPLOYEE PAYROLL TABLE                                          [🔍 Filter] [↕ Sort] [👁 Columns ▾]    │
│  Showing 1–50 of 1,247 · [< 1 2 3 … 25 >]                                              [📤 Export to Excel]   │
├──────────┬──────────────────┬──────┬──────┬──────┬──────────┬──────────┬───────────┬───────────┬──────────┬────┤
│ EMP ID   │ NAME             │ DEPT │ SHFT │ GRED │ BASE HRS │ OT HRS   │PIECE UNITS│ GROSS ($) │  NET ($) │STAT│
├──────────┼──────────────────┼──────┼──────┼──────┼──────────┼──────────┼───────────┼───────────┼──────────┼────┤
│ EMP-00001│ Aakash Salunkhe  │ ASM1 │ A1   │ L4   │    208   │    12    │       –   │   3,570   │   2,852  │ ✅ │
│ EMP-00002│ Bhavna Gaikwad   │ STMP │ B2   │ L2   │    208   │     0    │       –   │   2,383   │   1,873  │ ✅ │
│ EMP-00003│ Chandrakant Pol  │ WELD │ C3   │ L3   │    208   │     8    │       –   │   3,180   │   2,508  │ ✅ │
│ EMP-00004│ Deepa Shirke     │ PNTS │ A1   │ L2   │    208   │     0    │    1,240  │   2,893   │   2,278  │ ✅ │
│ EMP-00005│ Eknath Kadam     │ PACK │ B2   │ L1   │    200   │     0    │       –   │   1,833   │   1,522  │⚠FL│
│ EMP-00006│ Farida Shaikh    │ QCIN │ A1   │ L3   │    208   │     4    │       –   │   2,983   │   2,370  │ ✅ │
│ EMP-00007│ Gajanan Nayak    │ ASM3 │ C3   │ L2   │    208   │    16    │       –   │   2,653   │   2,077  │ ✅ │
│ EMP-00187│ Sunita Patil     │ STMP │ A1   │ L2   │    216   │    16    │       –   │   2,600   │    –70   │🔴NP│
│ EMP-00298│ Deepika Rao      │ QCIN │ A1   │ L3   │    176   │     0    │       –   │   2,533   │   2,008  │🟡PR│
│ EMP-00954│ Vivek Jadhav     │ WELD │ A1   │ L3   │    208   │    38    │       –   │   4,080   │   3,231  │🔴FL│
├──────────┴──────────────────┴──────┴──────┴──────┴──────────┴──────────┴───────────┴───────────┴──────────┴────┤
│  STATUS KEY:  ✅ CLEAN  ⚠FL FLAGGED  🟡PR PENDING_REVIEW  🔴NP NEGATIVE_NET  🔴FL FLAG_LOCKED                  │
├──────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│  CONTROL TOTALS RECONCILIATION                                                                                   │
│  ──────────────────────────────────────────────────────────────────────────────────────────────────────────────  │
│  METRIC                     │  CURRENT RUN (Jul)   │  PREVIOUS RUN (Jun)  │  VARIANCE    │  BUDGET (Jul)         │
│  ─────────────────────────── ─────────────────────── ─────────────────────── ─────────────  ───────────────────  │
│  Employee Count             │       1,247           │       1,241           │   +6 ✅      │       1,250           │
│  Total Base Wages ($)       │   3,201,800           │   3,142,900           │  +1.9% ✅    │   3,216,700           │
│  Total OT Pay ($)           │     153,700           │     138,200           │ +11.2% ⚠     │     133,300           │
│  Total Piece-Rate ($)       │     170,979           │     175,700           │  -2.7% ✅    │     166,700           │
│  Total Deductions ($)       │     913,500           │     896,800           │  +1.8% ✅    │     891,700           │
│  Net Payroll ($)            │   2,613,000           │   2,555,900           │  +2.2% ✅    │   2,591,700           │
└──────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

### Screen C: Time & Attendance Anomaly Resolution Workbench

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│  TIME & ATTENDANCE · ANOMALY RESOLUTION WORKBENCH · PUNE UNIT-2                                                 │
│  Period: Jul 1–22, 2026  │  [🔍 Date Range ▾] [Plant ▾] [Line ▾] [Shift ▾] [Anomaly Type ▾] [Assigned To ▾]  │
├──────────────┬───────────────┬───────────┬───────────┬────────────────────────────────────────────────────────┤
│ TOTAL ANOMALIES │ RESOLVED TODAY │ PENDING APPROVAL │ BLOCKED (Missing Data) │  AUTO-RESOLVED (Rules Engine)  │
│      156        │      89        │       43         │           9            │             15                 │
│  ▼ -12 vs yesterday       [🔄 Refresh]                                [⚡ Bulk Resolve by Rule] [📤 Export]    │
├──────────────┴───────────────┴───────────┴───────────┴────────────────────────────────────────────────────────┤
│  [☐ Select All]  [✅ Bulk Resolve]  [👤 Bulk Assign]  [📝 Apply Reason Code]  [🔒 Lock Selected]              │
├──────┬────────────────────┬──────┬───────┬───────────┬───────────┬───────────┬───────────┬─────────────┬───────┤
│ ☐    │ WORKER             │BADGE │ SHIFT │ EXP. IN   │ ACTUAL IN │ EXP. OUT  │ACTUAL OUT │ ANOMALY TYPE│STATUS │
├──────┼────────────────────┼──────┼───────┼───────────┼───────────┼───────────┼───────────┼─────────────┼───────┤
│ ☐    │EMP-00298 D.Rao     │14298 │ A1    │ 06:00     │ 06:00     │ 14:00     │  ──       │ MISSING OUT │🟡PEND │
│ ☐    │EMP-00187 S.Patil   │10187 │ A1    │ 06:00     │ 06:23 ⚠  │ 14:00     │ 14:02     │ LATE IN +23m│🔴OPEN │
│ ☐    │EMP-00731 K.Sharma  │13731 │ B2    │ 14:00     │ 13:41 ⚠  │ 22:00     │ 22:00     │ EARLY IN    │🟢RSLV │
│ ☐    │EMP-00954 V.Jadhav  │19954 │ A1    │ 06:00     │ 06:00     │ 14:00     │ 00:12+1 ⚠│ GAP >10h   │🔴OPEN │
│ ☐    │EMP-00412 R.Thorat  │14412 │ B2    │ 14:00     │  ──       │ 22:00     │  ──       │ MISSING BOTH│🔴BLKD │
│ ☐    │EMP-01089 N.Bhosale │11089 │ C3    │ 22:00     │ 22:03     │ 06:00+1   │ 06:01     │ NONE ✅     │🟢CLEN │
│ ☐    │EMP-00619 M.Kulkarn │16619 │ C3    │ 22:00     │ 22:00     │ 06:00+1   │ 06:00+1   │ NONE ✅     │🟢CLEN │
│ ☐    │EMP-00845 A.Desai   │18845 │ A1    │ 06:00     │ 05:58     │ 14:00     │ 14:00     │ EARLY (OK)  │🟢CLEN │
│ ☐    │EMP-00563 G.Mane    │15563 │ C3    │ 22:00     │ 22:00     │ 06:00+1   │ 03:18+1 ⚠│ EARLY OUT   │🔴OPEN │
│ ☐    │EMP-00488 L.More    │14488 │ A1    │ 06:00     │ 06:00     │ 14:00     │ 14:00     │ NONE ✅     │🟢CLEN │
│ ☐    │EMP-00377 P.Kamble  │13377 │ B2    │ 14:00     │  ──       │ 22:00     │  ──       │🤝 BUDDY PUN │🔴INVS │
├──────┴────────────────────┴──────┴───────┴───────────┴───────────┴───────────┴───────────┴─────────────┴───────┤
│  ▶ INLINE RESOLUTION PANEL (EMP-00298 Deepika Rao · MISSING OUT · Jul 18)                        [X Close]     │
│  ──────────────────────────────────────────────────────────────────────────────────────────────────────────────  │
│  Clock-In Photo (Biometric): [📷 07:18:34 · Face Match: 98.4% ✅]    Badge Photo: [📸 Enrolled 2024-03-12]     │
│  Expected Out: 14:00:00    │  Override Out Time: [14:00 ▾]   Date: [Jul 18, 2026]                              │
│  Reason Code: [Select ▾ → SV_FORGOT / DEVICE_ERROR / APPROVED_LEAVE / OFFSITE_WORK / OTHER]                   │
│  Resolution Note: [_________________________________________________________________]                          │
│  Supervisor Attestation: ☐  I, [Rajesh Pawar · Supervisor ASM3], confirm this override is accurate            │
│  [✅ Resolve & Save]  [📋 Flag for HR Review]  [⏭ Skip to Next]                                               │
└──────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

### Screen D: Worker Compliance Heat Map Dashboard

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│  COMPLIANCE TRACKER · PUNE UNIT-2 · As of Jul 22, 2026                                                         │
│  [Filter: ▾ All Depts] [▾ All Cert Types] [☐ Expired Only] [☐ Expiring ≤30d] [📤 Export] [📋 Bulk Renewal]   │
├─────────────────────────────────────────────────────────┬────────────────────────────────────────────────────────┤
│  PLANT FLOOR COMPLIANCE MAP (Pune Unit-2)               │  EXPIRY TIMELINE (Next 90 Days)                       │
│                                                         │                                                        │
│  ┌──────────────────────────────────────────────────┐  │  Forklift Op.  ██████████████░░░░░░░░░░  78% valid     │
│  │  BAY A · STAMPING     [████ 94%] 🟢              │  │  Elec. Safety  ████████████░░░░░░░░░░░░  66% valid     │
│  │  BAY B · ASSEMBLY L1  [████ 97%] 🟢              │  │  Chem. Handle  ██████████░░░░░░░░░░░░░░  58% valid ⚠  │
│  │  BAY C · ASSEMBLY L2  [████ 91%] 🟢              │  │  First Aid     ██████████████████░░░░░░  88% valid     │
│  │  BAY D · ASSEMBLY L3  [███  82%] 🟡              │  │  Fire Warden   ████████████████░░░░░░░░  79% valid     │
│  │  BAY E · WELDING      [██   71%] 🟡 ⚠            │  │  Confined Sp.  █████░░░░░░░░░░░░░░░░░░░  31% valid ⚠  │
│  │  BAY F · PAINT SHOP   [████ 96%] 🟢              │  │  Crane Op.     ███████████████░░░░░░░░░  74% valid     │
│  │  BAY G · QC INSP.     [████ 99%] 🟢              │  │  ISO 9001 QC   ██████████████████████░░  94% valid     │
│  │  BAY H · PACKAGING    [█    45%] 🔴 ⚠⚠           │  │                                                        │
│  │  ADMIN / OFFICES      [████ 88%] 🟢              │  │  LEGEND:  ██ Compliant  ░░ Expiring ≤30d  __ Expired  │
│  └──────────────────────────────────────────────────┘  │                                                        │
│  🟢 ≥90%  🟡 75–89%  🔴 <75%                           │  Overall Facility: 84.2%  ▼ -1.8% vs last month ⚠    │
├─────────────────────────────────────────────────────────┴────────────────────────────────────────────────────────┤
│  COMPLIANCE DETAIL TABLE                                                                       [☐ Select All]    │
│  Showing records expiring ≤ 30 days + all expired · 47 records                                                  │
├──────────┬──────────────────┬──────┬──────┬──────────────────┬────────────┬────────────┬──────┬────────┬────────┤
│ ☐ EMP ID │ NAME             │ DEPT │ LINE │ CERTIFICATION    │ ISSUED     │ EXPIRY     │ DAYS │ STATUS │ ACTION │
├──────────┼──────────────────┼──────┼──────┼──────────────────┼────────────┼────────────┼──────┼────────┼────────┤
│ ☐EMP-0563│ Ganesh Mane      │ WELD │ Bay-E│ Electrical Safety│ 2023-07-14 │ 2026-07-14 │ -8d  │🔴 EXPD │[Renew] │
│ ☐EMP-0731│ Kavya Sharma     │ PNTS │ Bay-F│ Chemical Handling│ 2024-08-01 │ 2026-08-01 │  10d │🟠 URG  │[Renew] │
│ ☐EMP-0412│ Ramesh Thorat    │ ASM3 │ Bay-D│ Fire Warden      │ 2024-08-15 │ 2026-08-15 │  24d │🟡 SOON │[Renew] │
│ ☐EMP-0187│ Sunita Patil     │ STMP │ Bay-A│ Confined Space   │ 2024-09-01 │ 2026-09-01 │  41d │🟢 OK   │[View]  │
│ ☐EMP-1089│ Nitin Bhosale    │ WELD │ Bay-E│ Crane Operator   │ 2023-06-30 │ 2026-06-30 │-22d  │🔴 EXPD │[LOCKED]│
│ ☐EMP-0845│ Arjun Desai      │ ASM1 │ Bay-B│ Electrical Safety│ 2024-07-28 │ 2026-07-28 │   6d │🔴 CRIT │[Renew] │
│ ☐EMP-0619│ Meera Kulkarni   │ PACK │ Bay-H│ Forklift Oper.   │ 2023-08-10 │ 2026-08-10 │  19d │🟠 URG  │[Renew] │
│ ☐EMP-0377│ Priya Kamble     │ STMP │ Bay-A│ First Aid / CPR  │ 2024-01-15 │ 2026-07-15 │  -7d │🔴 EXPD │[Renew] │
│ ☐EMP-0954│ Vivek Jadhav     │ WELD │ Bay-E│ Confined Space   │ 2022-07-20 │ 2026-07-20 │  -2d │🔴 EXPD │[LOCKED]│
│ ☐EMP-0298│ Deepika Rao      │ QCIN │ Bay-G│ ISO 9001 QC Insp │ 2024-08-20 │ 2026-08-20 │  29d │🟡 SOON │[Renew] │
├──────────┴──────────────────┴──────┴──────┴──────────────────┴────────────┴────────────┴──────┴────────┴────────┤
│  BULK ACTIONS:  [☐ Select Expired (4)]  [☐ Select Expiring ≤7d (2)]  [☐ Select Expiring ≤30d (10)]           │
│  → [📋 Generate Renewal Request Batch]  [👤 Assign to Training Coordinator: ___]  [📧 Notify Workers]          │
│  HARD LOCKS ACTIVE:  EMP-01089 Nitin Bhosale (Crane Op. -22d) · EMP-00954 Vivek Jadhav (Confined Sp. -2d)    │
│  → These workers CANNOT be assigned to roles requiring these certs until renewal is recorded. [View Locks]     │
└──────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## DELIVERABLE 4 — CORE INTERACTION FLOWS

### Flow 1: Worker Shift Swap — Full Approval Chain

**Actors:** Worker (Ramesh Thorat, EMP-00412) · Supervisor (Rajesh Pawar) · HR Administrator (Priya Nair) · System Rules Engine

**Trigger:** Ramesh cannot work his assigned B2 shift on Jul 25 (personal reason).

1. **[WORKER · ESS Mobile App]** Ramesh opens ESS PWA → taps "My Schedule" → selects Jul 25 B2 cell → taps "Request Swap."  
   *System:* Loads swap-eligible workers from same dept (ASM3), same plant, and same shift type (B2) with no conflict on Jul 25. Returns 4 candidates.

2. **[WORKER · ESS Mobile App]** Ramesh selects Sanjay Wagh (EMP-01102, B2 certified, no Jul 25 assignment) → taps "Send Swap Request" → enters reason: "Family function."  
   *System:* Logs request as `SWAP-2026-07-1847`, status = `PENDING_PEER`, timestamps actor. Fires WhatsApp notification to Sanjay Wagh: "EMP-00412 requests shift swap Jul 25 B2. Reply YES or NO."  
   *Business Rule:* Peer swap requests expire in 4 hours if unanswered.

3. **[PEER WORKER · WhatsApp / ESS]** Sanjay replies "YES" via WhatsApp bot.  
   *System:* Bot webhook receives confirmation → updates request status = `PENDING_SUPERVISOR` → pushes alert to Supervisor Rajesh Pawar's tablet app (badge count +1).

4. **[SUPERVISOR · Tablet App]** Rajesh opens "Pending Approvals" → sees SWAP-2026-07-1847 · Ramesh ↔ Sanjay · Jul 25 B2.  
   *System:* Displays constraint check results in the approval card:  
   ✅ No rest-period violation for either worker  
   ✅ Sanjay does not exceed weekly OT cap  
   ✅ ASM3 coverage remains ≥ required minimum  
   ⚠ Sanjay will reach 5 consecutive days after this swap (not a hard block, display only)  
   Rajesh reviews and taps "Approve."  
   *System:* Status → `PENDING_HR_REVIEW` (triggered because swap crosses a public-holiday adjacent date per plant config). HR flag auto-set.

5. **[HR ADMINISTRATOR · Desktop]** Priya Nair sees roster exception queue. Opens SWAP-2026-07-1847.  
   *System:* Shows full swap chain, both workers' CBA entitlements, coverage impact table.  
   *Business Rule:* HR override is required for swaps within 3 days of a public holiday per CBA Clause 7.4.  
   Priya adds note "Approved per CBA 7.4 one-time exception" → clicks "Final Approve."

6. **[SYSTEM · Rules Engine]** Executes roster update atomically:  
   - Removes B2 Jul 25 from Ramesh Thorat's roster  
   - Assigns B2 Jul 25 to Sanjay Wagh  
   - Adds compensatory B2 Oct 12 back to Ramesh (CBA swap entitlement)  
   - Logs audit trail entry: `SWAP-2026-07-1847 | APPROVED | Priya Nair | 2026-07-22 10:44:18`

7. **[SYSTEM · Notifications]** Sends confirmation:  
   - WhatsApp to Ramesh: "Swap approved. Jul 25 B2 removed from your schedule."  
   - WhatsApp to Sanjay: "You have been assigned B2 Jul 25. Report at 14:00."  
   - Email to Supervisor with updated roster PDF attachment.

8. **[SYSTEM · Payroll Engine]** Flags both workers' timecards for Jul 25 as "Swap-adjusted." Payroll engine will read actual punches (not original roster) for pay calculation. No payroll impact for same-shift same-grade swap.  
   *Error handling:* If Sanjay punches in <11h after his prior shift, T&A engine auto-creates anomaly `REST_PERIOD_VIOLATION_POST_SWAP` and assigns to supervisor for resolution before payroll lock.

---

### Flow 2: End-of-Month Payroll Close with Anomaly Resolution

**Actors:** Payroll Manager (Priya Nair) · Supervisors · CFO (Anand Kulkarni) · System

**Trigger:** Jul 31 payroll close process initiated.

1. **[PAYROLL MANAGER · Desktop]** Priya opens Payroll → "New Pay Run" → selects Plant: Pune Unit-2 · Period: Jul 1–31, 2026 → clicks "Initialize Run."  
   *System:* Creates Run ID `PR-2026-07-PU2`. Pulls all 1,247 active employee records into run scope. Status = `DRAFT`.

2. **[SYSTEM · T&A Integration]** Automatically attempts timecard import:  
   - Queries T&A engine for all approved timecards, Jul 1–31  
   - Result: 1,224 workers have fully approved timecards  
   - 23 workers have open anomalies → Run status flag = `BLOCKED_ANOMALIES`  
   *System:* Generates Anomaly Resolution list and emails to supervisors of affected workers with 4-hour SLA.

3. **[SUPERVISORS · Tablet / Desktop]** Each supervisor resolves their workers' anomalies via the Anomaly Workbench:  
   - Missing punches: enter override time + reason code  
   - Biometric failures: attach manual sign-in sheet photo  
   - Unauthorized absences: select "Unpaid Absence" reason → deduction auto-queued  
   *System:* Each resolution updates anomaly status. When all 23 are resolved (or HR-escalated), T&A sends completion signal to Payroll Engine.

4. **[PAYROLL MANAGER]** Receives "Timecards Ready" notification. Clicks "Run Payroll Calculation."  
   *System:* Executes calculation for all 1,247 workers in parallel batch:  
   - Step 1: Load hours (base, OT, piece-rate units) from locked timecards  
   - Step 2: Apply pay rates from grade matrix (effective-dated as of Jul 1)  
   - Step 3: Apply shift differentials (night +12%, weekend +8%, holiday +25%)  
   - Step 4: Calculate gross (base + OT + piece-rate + allowances)  
   - Step 5: Compute pre-tax deductions (PF, ESI, advance recovery)  
   - Step 6: Apply tax withholding (multi-slab: 5%/10%/20%/30% based on annualized income)  
   - Step 7: Apply post-tax deductions (union dues, canteen, uniform recovery)  
   - Step 8: Net pay = Gross – Total Deductions  
   - Step 9: Flag any negative net pay records  
   *System:* Calculation completes in 45–90 seconds. Status → `CALCULATED`.

5. **[PAYROLL MANAGER]** Reviews Anomaly Panel (23 post-calc flags):  
   - 1 negative net pay: adjusts deduction schedule for Sunita Patil  
   - 2 gross variance >20%: verifies piece-rate data import for Nitin Bhosale, confirms manually  
   - OT cap exceeded: obtains supervisor written approval for Vivek Jadhav 38h OT  
   Resolves all flags → clicks "Mark All Resolved."

6. **[PAYROLL MANAGER]** Reviews Control Totals:  
   - Compares Current vs. Prior run, vs. Budget  
   - Overtime variance flagged (+15.3%) — enters explanation note for CFO: "3 emergency weekend production runs Jul 19–20"  
   Clicks "Lock Run." Run status → `LOCKED`. No further edits possible without CFO override.

7. **[CFO · Email Notification]** Anand Kulkarni receives approval request email with:  
   - 1-page PDF summary (totals, variances, anomaly count, explanation notes)  
   - Link to payroll dashboard (read-only CFO view)  
   CFO logs in, reviews, types digital approval PIN → clicks "Approve for Payment." Status → `APPROVED`.

8. **[SYSTEM]** On CFO approval, auto-executes:  
   - Generates 1,247 individual payslip PDFs (multi-language per worker preference)  
   - Builds bank transfer file (NACHA format for HDFC bulk transfer)  
   - Posts payroll journal entry to GL (DR: Wages Payable / CR: Bank)  
   - Archives complete audit trail with all approvals, timestamps, actor names, and before/after values  
   - Sends payslip to each worker (WhatsApp PDF + ESS portal)  
   - Status → `SENT`

9. **[SYSTEM · Audit Seal]** Audit trail sealed. Any post-payment correction requires a `REVERSAL` run with mandatory CFO re-approval and reason documentation. Original run locked permanently (read-only).  
   *Error handling:* If bank transfer file rejected by bank API (invalid account, insufficient funds), System creates `PAYMENT_FAILURE` alert, notifies Payroll Manager with list of failed workers, queues for manual re-processing.

---

### Flow 3: New Hire Onboarding (Shop Floor Worker)

**Actors:** HR Officer (Meena Joshi) · New Worker (Suresh Kumbhar) · Supervisor (Rajesh Pawar) · Safety Officer · System

**Trigger:** Offer letter accepted for EMP-01248 Suresh Kumbhar, joining Aug 1 as Assembly Line 1 (ASM1), Grade L1, A-Shift.

1. **[HR OFFICER · Desktop]** Meena opens Workforce → "Add New Worker" → enters Suresh's details:  
   Full Name / DOB / National ID (Aadhaar: 7412-XXXX-XXXX) / Mobile / Address / Bank Account / Emergency Contact.  
   *System:* Runs duplicate detection against National ID and mobile number → returns "No duplicate found." Assigns Employee ID: `EMP-01248`. Creates worker record status = `PRE-HIRE`.

2. **[SYSTEM · Document Checklist]** Auto-generates required document checklist based on worker type (Permanent, L1, Manufacturing):  
   - Proof of Identity ✗  
   - Proof of Address ✗  
   - Educational Certificate ✗  
   - Medical Fitness Certificate ✗  
   - Bank Account Proof ✗  
   - Previous Employment Relieving Letter ✗  
   Meena uploads scans → each document triggers virus scan + file type validation → stored in Document Vault with hash.

3. **[HR OFFICER]** Assigns plant: Pune Unit-2 · Dept: Assembly Line 1 (Bay-B) · Cost Center: CC-ASM1-PU2 · Reports To: Rajesh Pawar · Join Date: Aug 1, 2026. Sets probation period: 6 months (ends Jan 31, 2027).  
   *System:* Effective-dates the position record. Creates compensation record: Grade L1, Basic Wage $1,500/month. Adds to payroll scope for Aug period.

4. **[SYSTEM · Badge Assignment]** Auto-assigns next available badge number: `Badge #11248`. Prints badge issuance request to HR printer. Badge is physically printed and handed to Suresh on Day 1.

5. **[BIOMETRIC ENROLLMENT · Kiosk]** Suresh visits biometric kiosk with HR escort. HR Officer enters `EMP-01248` to open enrollment mode.  
   *System:* Kiosk prompts: capture fingerprint (both index fingers, 3 passes each) → facial photo (front + slight left/right) → stores encrypted biometric template linked to EMP-01248.  
   Enrollment status: `BIOMETRIC_ENROLLED`. T&A engine will now recognize Suresh at any kiosk.

6. **[SUPERVISOR · Tablet]** Rajesh Pawar receives "New Worker Joining Aug 1" notification → opens onboarding card for Suresh → assigns to A1 Shift Aug 1 roster (Week 32) → confirms production line Bay-B.  
   *System:* Updates roster. Suresh appears in week 32 Shift Roster Grid.

7. **[SAFETY OFFICER · Desktop]** Opens Compliance → selects EMP-01248 → Assigns baseline certification requirements for ASM1/L1 workers:  
   - First Aid / CPR → mandatory (schedule within 30 days)  
   - Fire Warden → mandatory (schedule within 60 days)  
   - Machine Safety (Induction) → must complete Day 1 before assigned to line  
   Safety Officer enrolls Suresh in Aug 4 Machine Safety Induction class.

8. **[SYSTEM · PPE Assignment]** Auto-triggers PPE kit assignment based on role template (ASM1):  
   - Safety Helmet (Size: M) · Safety Shoes (Size: 8) · Hi-Vis Vest · Safety Glasses · Gloves (Type-B).  
   PPE Kit Request email sent to Stores. Stores confirms issuance → HR records PPE issued date in Suresh's profile.

9. **[SYSTEM · Payroll Inclusion]** On Aug 1, Suresh's first clock-in activates payroll inclusion. Payroll Engine calculates prorated August pay (full month if joined Aug 1). PF and ESI registrations filed via statutory integration on Day 1.  
   *Error handling:* If biometric enrollment fails (fingerprint quality <85%), system falls back to PIN-based entry and flags biometric re-enrollment within 5 working days. If National ID is flagged as existing in another plant tenant, HR Admin receives deduplication alert and must manually verify before activating.

---

### Flow 4: Certification Expiry → Role Restriction → Renewal → Reinstatement

**Actors:** System (automated) · Safety Officer (Anjali Singh) · Worker (Ganesh Mane, EMP-00563) · Training Coordinator · Supervisor (Rajesh Pawar)

**Trigger:** EMP-00563 Ganesh Mane's Electrical Safety Certificate expired Jul 14, 2026. He is assigned to Welding Bay-E which requires this cert.

1. **[SYSTEM · T-90 days = Apr 14]** Auto-generates email to Ganesh's supervisor (Rajesh) and Safety Officer: "Ganesh Mane's Electrical Safety cert expires in 90 days (Jul 14). Please plan renewal."  
   *System:* Creates renewal task in Compliance module → status `UPCOMING`. No restriction yet.

2. **[SYSTEM · T-30 days = Jun 14]** No renewal action taken. Escalates: amber alert on Compliance Dashboard. Email to Safety Officer and HR Admin. Compliance status → `EXPIRING_SOON`.

3. **[SYSTEM · T-7 days = Jul 7]** Still not renewed. Critical alert: red banner on supervisor's roster grid for Ganesh's row. SMS to Safety Officer. Status → `CRITICAL`.

4. **[SYSTEM · T=0 / Jul 14 · Expiry Day]** Certification expires. System executes hard lock:  
   - Sets `CERT_LOCK: ELECTRICAL_SAFETY` on EMP-00563  
   - If Ganesh is currently assigned to any future shifts in Welding Bay-E (which requires cert): system flags those shifts in roster grid with ⛔ icon  
   - Supervisor Rajesh receives alert: "Ganesh Mane cannot be assigned to roles requiring Electrical Safety cert. 4 upcoming shifts affected."  
   - Roster engine blocks any new shift assignment to Welding/Electrical roles for EMP-00563  
   *System:* Does NOT remove Ganesh from current-day shift if already clocked in (to avoid operational disruption). Logs safety exception that supervisor must acknowledge.

5. **[SUPERVISOR · Tablet]** Rajesh views alert → sees 4 affected shifts (Jul 17, 18, 21, 22).  
   - Reassigns Ganesh to non-electrical Packaging Bay-H (no cert restriction) for interim shifts  
   - Finds a certified replacement for Welding Bay-E  
   *System:* Updates roster. Shift swap does not require peer agreement in emergency-restriction scenarios.

6. **[SAFETY OFFICER · Desktop]** Anjali opens Compliance → EMP-00563 → clicks "Initiate Renewal" → selects cert type (Electrical Safety) → Training Provider: Pune Industrial Safety Academy → Training Date: Jul 28, 2026 → clicks "Enroll."  
   *System:* Creates renewal record status = `ENROLLED`. Training Coordinator receives enrollment confirmation email.

7. **[TRAINING COORDINATOR]** Confirms Ganesh attended training (Jul 28). Uploads new certificate scan. Enters: New Cert No: `PISA-ES-2026-4412` · Issue Date: Jul 28, 2026 · Expiry: Jul 27, 2028.  
   *System:* Validates certificate (not expired, issue date ≥ today, expiry > today). Status → `PENDING_SAFETY_OFFICER_APPROVAL`.

8. **[SAFETY OFFICER]** Reviews uploaded cert scan → verifies issuing body is on approved provider list → clicks "Approve & Record."  
   *System:* Records certification. Sets next expiry reminder cycle (T-90: Apr 28, 2028). Certification status → `VALID`.

9. **[SYSTEM · Reinstatement]** Automatically lifts `CERT_LOCK: ELECTRICAL_SAFETY` from EMP-00563.  
   - Supervisor Rajesh receives notification: "Ganesh Mane is now eligible for Welding Bay-E roles."  
   - Roster engine re-enables Welding assignment for EMP-00563  
   - Compliance dashboard updates Bay-E compliance score  
   - Audit trail: `CERT_LOCK_LIFTED | EMP-00563 | Electrical Safety | Anjali Singh | 2026-07-29 14:22:07`  
   *Error handling:* If uploaded certificate scan fails OCR validation (provider name or dates not readable), system returns to `PENDING_MANUAL_VERIFY` state and notifies Safety Officer to manually confirm fields. Hard lock remains until Safety Officer gives explicit approval.

---

## DELIVERABLE 5 — TECH STACK & COMPONENT SPECIFICATIONS

### 5A — Technology Stack Recommendations

**UI Component Library: Ant Design 5.x**  
Justification: Ant Design provides the most comprehensive out-of-the-box ERP-grade component set — Table, Form, DatePicker (with range), Modal, Drawer, Tabs, Tree, Steps, and Tag components are battle-tested for data-dense admin interfaces. Its Table component has built-in virtual scrolling, fixed columns, column sorting, and expandable rows — all required here. shadcn/ui + Radix is excellent for consumer-grade apps but requires significant custom work to reach this density. Mantine is a strong second choice. For factory HRMS at this complexity, Ant Design's investment in enterprise patterns wins. Use `@ant-design/plots` for inline charts.

**Table/Grid Engine: AG Grid Enterprise (v31+)**  
Justification: For tables of 500–2,000 workers with multi-column sort, column pinning, row grouping, inline editing, and clipboard operations, AG Grid Enterprise is the only production-ready choice. TanStack Table v8 is used in the provided component (open-source constraint), but in a real production deployment, AG Grid Enterprise handles 100,000+ rows at 60fps via canvas rendering. AG Grid also provides Excel export natively, avoiding client-side heavy libraries.

**State Management: TanStack Query v5 + Zustand**  
Justification: TanStack Query handles all server state (API fetching, caching, background refetch, optimistic updates, offline persistence). Zustand manages global UI state (selected plant, active run ID, sidebar collapse, selected rows, inspector panel state). Redux Toolkit is overkill for this architecture — its boilerplate cost is not justified when TanStack Query owns 90% of state complexity.

**Charts / Visualization: Apache ECharts (via echarts-for-react)**  
Justification: ECharts outperforms Recharts and Nivo for the volume and complexity of charts in this system — Gantt-style roster view, heatmaps (compliance), multi-axis overtime trend charts, and treemap org charts. ECharts handles large datasets client-side with canvas rendering and has native support for the heat map and Gantt chart types needed here. Recharts is React-friendly but SVG-based and degrades at scale.

**Date / Time / Shift Logic: date-fns v3 + date-fns-tz**  
Justification: Factory HRMS has intense timezone handling (multi-plant, IST vs. UTC shift boundaries, DST rules), CBA-aware date math (consecutive days, rest gap hours between shifts, public holiday detection). date-fns is tree-shakeable, immutable, and has the widest ecosystem. Luxon is excellent but heavier. The Temporal API (TC39) is not yet production-ready in all target browsers. Use `date-fns-tz` for timezone-aware shift boundary calculations.

**Offline / PWA Layer: Workbox 7 + TanStack Query Persister**  
Justification: The ESS PWA and supervisor tablet app need offline resilience for 3G/intermittent factory floor conditions. Workbox provides the Service Worker caching strategy (StaleWhileRevalidate for roster data, CacheFirst for static assets, NetworkFirst for live punch data). TanStack Query's `persistQueryClient` with IndexedDB adapter enables offline read of last-fetched data and queuing of mutations (leave requests, punch corrections) for sync when connectivity returns.

**PDF Generation: React-PDF (client-side) + Puppeteer (server-side)**  
Justification: Payslips are generated server-side via Puppeteer (Node.js) — headless Chromium renders the payslip HTML template to PDF at scale (1,247 payslips in parallel workers). This ensures consistent rendering regardless of client device. React-PDF is used client-side for on-demand single payslip preview in the browser without a server round-trip.

**Biometric Hardware Bridge:**  
Pattern: Hardware (fingerprint scanner / RFID reader) connects to a local Windows/Linux kiosk via USB. A lightweight local agent (Node.js or Python) runs on the kiosk and exposes a `localhost:8765` REST API (`POST /punch` → `{badge_id, timestamp, biometric_match_score}`). The main HRMS web app communicates with the kiosk agent via WebSocket (secure local WSS). For non-kiosk environments, WebUSB API can directly access USB HID biometric devices from Chrome, but this requires vendor driver support. The REST middleware pattern is recommended for production as it supports firmware updates and device swaps without front-end changes.

---

### 5B — Production-Ready React Components

> **All three components are delivered as standalone `.tsx` files. See:**
> - `WorkforceTable.tsx` — Full-featured data-dense worker registry table (TanStack Table v8 + Tailwind)
> - `ShiftCell.tsx` — Roster grid cell with drag-drop, conflict overlay, shift assignment popover
> - `PayrollStatusBadge.tsx` — Multi-state payroll badge with animated states + full audit trail popover

---

## DEPENDENCY MAP

```mermaid
graph LR
  subgraph CORE["Core Data Entities"]
    WM[("Worker Master\n(EMP Record)")]
    CC[("Cost Center /\nOrg Hierarchy")]
    PG[("Pay Grade\nMatrix")]
  end

  subgraph MOD1["Module 1 · Workforce"]
    WR[Worker Registry]
    DOC[Document Vault]
    BIO[Biometric Enrollment]
  end

  subgraph MOD2["Module 2 · Roster"]
    RB[Roster Builder]
    SP[Shift Patterns]
    SWP[Swap Workflow]
  end

  subgraph MOD3["Module 3 · T&A"]
    PUNCH[Clock-In Engine]
    ANOM[Anomaly Workbench]
    TCARD[Timecard Lock]
  end

  subgraph MOD4["Module 4 · Payroll"]
    PRUN[Payroll Run Engine]
    CALC[Calculation Engine]
    BANK[Bank File Builder]
    GL[GL Journal Export]
    SLIP[Payslip Generator]
  end

  subgraph MOD5["Module 5 · Compliance"]
    CERT[Cert Tracker]
    PPE[PPE Manager]
    INC[Incident Register]
    LOCK[Hard-Lock Engine]
  end

  subgraph MOD6["Module 6 · Analytics"]
    LC[Labor Cost View]
    WFM[Workforce Metrics]
    PROD[Production Integration]
  end

  subgraph ESS["Module 7 · ESS"]
    WPORTAL[Worker Portal]
    SUP[Supervisor Mobile]
  end

  %% Core flows
  WM --> WR
  WM --> RB
  WM --> PUNCH
  WM --> PRUN
  WM --> CERT
  CC --> WM
  PG --> CALC

  %% Roster → T&A → Payroll chain
  SP --> RB
  RB --> PUNCH
  SWP --> RB
  PUNCH --> ANOM
  ANOM --> TCARD
  TCARD --> PRUN
  PRUN --> CALC
  CALC --> BANK
  CALC --> SLIP
  CALC --> GL

  %% Compliance → Roster hard lock
  CERT --> LOCK
  LOCK --> RB
  BIO --> PUNCH

  %% Analytics feeds
  TCARD --> LC
  CALC --> LC
  PROD --> LC
  WM --> WFM
  LC --> WFM

  %% ESS reads
  TCARD --> WPORTAL
  SLIP --> WPORTAL
  RB --> WPORTAL
  CERT --> WPORTAL
  RB --> SUP
  ANOM --> SUP
  SWP --> SUP

  %% Styling
  classDef core fill:#1e3a5f,stroke:#3b82f6,color:#93c5fd
  classDef mod1 fill:#1a2e22,stroke:#22c55e,color:#86efac
  classDef mod2 fill:#2d1b4e,stroke:#a855f7,color:#d8b4fe
  classDef mod3 fill:#1e2a1e,stroke:#4ade80,color:#86efac
  classDef mod4 fill:#1c2a1c,stroke:#facc15,color:#fef08a
  classDef mod5 fill:#2d1515,stroke:#f87171,color:#fca5a5
  classDef mod6 fill:#1a1f35,stroke:#60a5fa,color:#93c5fd
  classDef ess   fill:#1a1f1a,stroke:#94a3b8,color:#cbd5e1

  class WM,CC,PG core
  class WR,DOC,BIO mod1
  class RB,SP,SWP mod2
  class PUNCH,ANOM,TCARD mod3
  class PRUN,CALC,BANK,GL,SLIP mod4
  class CERT,PPE,INC,LOCK mod5
  class LC,WFM,PROD mod6
  class WPORTAL,SUP ess
```

---

## STYLE SYSTEM REFERENCE

### Typographic Scale (ERP Dense Mode)

| Token              | Size     | Weight | Usage                                      |
|--------------------|----------|--------|--------------------------------------------|
| `text-table-data`  | 11px     | 400    | Standard table cell content                |
| `text-table-id`    | 11px     | 600    | Employee IDs, badge numbers (mono)         |
| `text-table-header`| 10px     | 700    | Column headers (uppercase + tracking)      |
| `text-chip`        | 9–10px   | 700    | Status chips, audit badges, cert codes     |
| `text-label`       | 11px     | 500    | Form field labels                          |
| `text-input`       | 12px     | 400    | Form input values                          |
| `text-section-h`   | 13px     | 600    | Card/panel section titles                  |
| `text-page-h`      | 15px     | 700    | Page-level headers                         |
| `text-kiosk`       | 18–24px  | 700    | ESS kiosk primary actions (touch targets)  |
| `font-mono`        | as above | —      | All IDs, codes, timestamps, currency       |

### Color Token Matrix

| Token                   | Hex       | Usage                                      |
|-------------------------|-----------|--------------------------------------------|
| `--color-bg-base`       | `#0F172A` | App background, top bar                    |
| `--color-bg-surface`    | `#1E293B` | Sidebar, card backgrounds                  |
| `--color-bg-elevated`   | `#334155` | Table row hover, selected state            |
| `--color-border`        | `#334155` | Default borders, table dividers            |
| `--color-border-strong` | `#475569` | Focused elements, section dividers         |
| `--color-text-primary`  | `#F1F5F9` | Primary text, table data                   |
| `--color-text-secondary`| `#94A3B8` | Labels, sub-text, column headers           |
| `--color-text-muted`    | `#475569` | Placeholder text, disabled states          |
| `--color-accent`        | `#38BDF8` | Links, active nav, focused inputs          |
| `--color-success`       | `#34D399` | Active status, clean audit, compliant cert |
| `--color-warning`       | `#FBBF24` | Probation, expiring certs (≤30d), anomaly  |
| `--color-critical`      | `#F87171` | Errors, expired certs, negative pay, fired |
| `--color-pending`       | `#A78BFA` | Pending review, calculating, in-progress   |
| `--color-shift-a1`      | `#0EA5E9` | Day shift (A1) — blue                      |
| `--color-shift-b2`      | `#A855F7` | Swing shift (B2) — violet                  |
| `--color-shift-c3`      | `#6366F1` | Night shift (C3) — indigo                  |

### Grid Density Rules

- **Default row height:** 32px (desktop admin tables)
- **Compact row height:** 26px (payroll master table, anomaly queue)
- **Minimum column width:** 48px (checkbox/icon columns), 80px (data columns)
- **Table font size:** 11px data / 10px headers
- **Frozen columns:** First 2 columns always sticky-left (EMP ID + Name)
- **Pagination:** Strict 50-row pages for payroll runs (audit compliance); infinite scroll for roster and workforce registry
- **Sort behavior:** Click = ascending; click again = descending; third click = clear; Shift+click = add to multi-sort; sort indicator shown in header
- **Column reorder:** Drag header to reorder; persisted per user in localStorage
- **Export:** Current filter + sort state is applied to export (not full dataset)

