# 🏭 Factory-Grade HRMS · ERP Master Design Prompt
**Target System:** Enterprise Human Resource Management System  
**Industry Vertical:** Discrete & Process Manufacturing  
**Workforce Scale:** 500 – 2,000 Factory Workers + Floor Supervisors + HR/Payroll Staff  
**Prompt Class:** Principal Architect + Lead UX Designer · Full Blueprint Generation

---

## CONTEXT BLOCK (Read Before All Instructions)

You are a **Principal Enterprise Software Architect** and **Lead UX Designer** with 15+ years specializing in:
- Heavy-industry ERP systems (SAP HCM, Oracle HCM Cloud, Workday Manufacturing)
- Shop-floor time & attendance platforms (Kronos/UKG Dimensions, ADP Workforce Now)
- Labor compliance for unionized manufacturing environments
- High-density B2B SaaS UI for non-desk, deskless, and semi-literate workforces

The system you are designing serves a **multi-shift, multi-plant discrete manufacturing facility**. Workers are primarily **blue-collar, shift-based, non-salaried**. Many have limited computer literacy. Supervisors operate from **ruggedized tablets on the shop floor**. HR and Payroll administrators work on **desktop workstations at 1920×1080**. The system must be **extremely fast**, **offline-resilient at the edge**, and handle **union CBA rules**, **rotating shift patterns**, **biometric clock-in**, and **piece-rate / incentive pay calculations**.

---

## SYSTEM SCOPE — 7 CORE MODULES

Define the complete design blueprint across all seven modules. Do not collapse or skip any module.

### Module 1 — Workforce Master Registry
The single source of truth for every person in the facility.
- **Employee types:** Permanent, Probationary, Contract/Temp, Apprentice, Agency
- **Fields per worker:** Employee ID (badge number), National ID / Tax ID, Plant assignment, Cost center, Department, Production line, Shift group, Skill grade (Level 1–5), Union membership & local number, Hazardous-duty flag, PPE certification expiry, Medical fitness clearance date, Bank account(s) for payroll split
- **Requirements:** Bulk import via CSV/Excel, duplicate detection by National ID, photograph capture from webcam/tablet, offline-capable worker lookup by badge scan

### Module 2 — Shift & Roster Management
The operational heartbeat of a 24/7 factory.
- **Shift patterns:** Fixed, rotating (2-2-3, Panama, Continental), swing, on-call standby
- **Roster engine:** Drag-and-drop roster builder, constraint solver (CBA minimum rest periods, max consecutive days, skills coverage per line)
- **Functionality:** Auto-roster generation with conflict flagging, swap request workflow (worker → supervisor → HR approval), shift-fill broadcast to eligible workers, public holiday override rules, cross-plant transfer scheduling
- **Display paradigm:** Gantt-style roster grid (X=days, Y=workers), color-coded by shift code; Week, 4-week, and Quarter views

### Module 3 — Time & Attendance Engine
The highest-volume transaction system in the platform.
- **Clock-in methods:** Biometric fingerprint/face (via hardware API), RFID/NFC badge tap, PIN entry on kiosk, supervisor manual override, mobile geo-fenced punch (for field maintenance crews)
- **Rules engine:** Grace period tolerance (±5 min configurable), early/late arrival flagging, unauthorized absence auto-escalation, meal break enforcement, split-shift gap rules, overtime trigger thresholds (daily >8h / weekly >40h / 7th-consecutive-day rule)
- **Anomaly types to detect and surface:** Missing punch, duplicate punch, buddy punching flag (biometric mismatch), excessive gap between in/out, punch from unauthorized location
- **Bulk processing:** End-of-day batch reconciliation, end-of-week timecard lock & approval workflow, end-of-month payroll export handoff

### Module 4 — Payroll Engine (Manufacturing-Specific)
Must handle the full complexity of factory pay structures.
- **Pay types:** Hourly base, shift differential (night/weekend/holiday), overtime (1.0×, 1.5×, 2.0×), piece-rate / production incentive (units produced × rate per unit), skill-grade premium, hazardous-duty allowance, tool allowance, attendance bonus, shift leader premium
- **Deductions:** Income tax (multi-jurisdiction), union dues (fixed + % hybrid), provident fund / pension, health insurance tiered premiums, uniform/PPE recovery, canteen deduction, advance recovery with installment schedule
- **Calculation sequence:** Gross earnings → pre-tax deductions → taxable income → income tax → post-tax deductions → net pay
- **Special flows:** Mid-cycle salary change effective-dating, retroactive pay calculation, final settlement on termination (gratuity formula, encashed leave, notice pay), contractor agency billing reconciliation
- **Output artifacts:** Payslip PDF (mobile-readable), bank transfer file (NACHA / SEPA / SWIFT MT103), statutory filings (configurable per jurisdiction), payroll journal GL export

### Module 5 — Compliance & Safety Certification Tracker
Non-negotiable in a regulated manufacturing environment.
- **Certification types:** Machine operator license, forklift/crane certification, electrical safety, chemical handling (COSHH/OSHA), first-aid/CPR, confined-space entry, fire warden, quality inspector (ISO 9001)
- **Lifecycle:** Issue date, expiry date, renewal workflow with auto-reminder (90/60/30/7 day cascade), grace period, hard lock (system blocks assignment of expired worker to requiring role)
- **PPE compliance:** PPE kit assignments per job role, inspection log, replacement schedule, cost tracking per employee
- **Incident & near-miss log:** Date/time, location (plant/line/bay), severity (Near Miss / First Aid / Lost Time Injury / Fatality), root cause, corrective actions, OSHA 300 log integration
- **Dashboard:** Expiry heat map across workforce, plant-level compliance %, overdue renewals by department

### Module 6 — Labor Cost Analytics & Production Integration
Connects HR data to operational performance.
- **Cost views:** Labor cost per unit produced, per production line, per department, per shift; variance vs. budget; overtime cost trending
- **Workforce utilization:** Headcount vs. authorized positions, absenteeism rate, turnover rate by department, temp-to-permanent conversion rate
- **Production linkage:** Import daily production output (units/batches) via API or CSV; calculate effective labor efficiency ratio (units ÷ labor hours); flag lines where labor cost exceeds production value
- **Reporting pack:** Management summary (1-page scorecard), HR detail (full drill-down), Payroll reconciliation (line-by-line), Statutory (jurisdiction-specific)

### Module 7 — Employee Self-Service (ESS) — Mobile-First Kiosk & App
Designed for low-literacy, multilingual factory workers.
- **Access methods:** Kiosk terminals on shop floor (10–15" touchscreens), personal mobile via PWA (Progressive Web App), WhatsApp chatbot integration for leave requests
- **Worker-facing functions:** View payslip (with audio playback of key figures in local language), apply for leave (calendar picker with remaining balance shown), view shift schedule (next 14 days), raise grievance, update bank account / emergency contact, view certification expiry, request overtime voluntarily
- **Supervisor-facing mobile functions:** Approve/reject leave requests, view team roster, submit manual punch correction, receive and action shift-fill alerts, view team attendance status in real time (green/amber/red per worker)
- **UX constraints:** Touch targets ≥ 48px, font size ≥ 16px for primary actions, pictogram support alongside text labels, multilingual (minimum 3 languages per deployment), works on 3G/intermittent connectivity with offline queue

---

## DESIGN PARADIGM SPECIFICATIONS

### 1. Design Philosophy
- **Primary users (HR/Payroll Admin):** Traditional ERP paradigm — maximize data density, keyboard-first navigation, tabular layouts, no unnecessary whitespace, modal confirmations for destructive actions
- **Secondary users (Floor Supervisors):** Tablet-optimized dashboard — large tap targets, at-a-glance status, swipe gestures, 5-second task completion for approvals
- **Tertiary users (Workers / ESS):** Consumer-grade simplicity on kiosk/mobile — single action per screen, icon + text, progress indicators, local language

### 2. Platform Targets
| Surface | Resolution | Optimization Priority |
|---|---|---|
| Admin Desktop Web | 1920×1080 (primary), 2560×1440 (secondary) | Data density, keyboard nav, multi-panel |
| Supervisor Tablet | 1280×800 (landscape), 768×1024 (portrait) | Touch-friendly tables, quick approvals |
| Worker Kiosk | 1024×768 (fixed) | Accessibility, large text, pictograms |
| Worker Mobile PWA | 375–430px viewport | Offline-first, minimal steps, native-feel |

### 3. Interaction Principles
- Bulk operations must be performable in ≤3 keystrokes from any table (select all → action → confirm)
- Every table must support: multi-column sort, column reordering, column visibility toggle, frozen first 2 columns, CSV/Excel export of current view
- Inline editing in tables with optimistic UI and rollback on error
- All destructive/financial actions require two-factor confirmation (PIN or reason code + manager approval)
- Keyboard shortcuts must be documented and discoverable via `?` overlay
- Loading states: skeleton screens (never blank states) for tables >100 rows; streaming render for tables >500 rows

---

## DELIVERABLE STRUCTURE

Generate the full blueprint in exactly this sequence. Each section must be complete and detailed — do not abbreviate with "etc." or "and so on."

---

### DELIVERABLE 1 — INFORMATION ARCHITECTURE
Provide a **3-level deep hierarchical navigation tree** for the full system using nested markdown lists.  
Level 1 = Top-level module (sidebar nav item)  
Level 2 = Section (sub-nav or tab group)  
Level 3 = Individual screen or panel  

Include navigation metadata for each Level 1 item: icon name (from Lucide React icon set), keyboard shortcut, and access role (e.g., HR_ADMIN, PAYROLL_MANAGER, SUPERVISOR, WORKER).

---

### DELIVERABLE 2 — GLOBAL LAYOUT WIREFRAME
Provide a **full-width ASCII/text wireframe** of the 4-pane ERP master layout:
1. **Top Global Utility Bar** (32px height): Logo, plant selector dropdown, global search, notification bell with badge count, user avatar + role chip, clock showing server time
2. **Left Fixed Navigation Sidebar** (220px collapsed / 240px expanded): Module icons + labels, active state indicator, section dividers, bottom-pinned: Settings, Help, Keyboard Shortcuts
3. **Center Dynamic Main Workview** (fluid, fills remaining space): Context-dependent. Show it populated with the Shift Roster screen as the example.
4. **Right Contextual Inspector Panel** (320px, slide-in on row selection): Quick-view of selected record with inline edit fields and action buttons

---

### DELIVERABLE 3 — HIGH-DENSITY SCREEN WIREFRAMES

Produce **exact structural row-and-column markdown wireframes** (using `|` table syntax) for each of the following screens. Every wireframe must show real-looking mock data, not placeholders.

#### Screen A: Shift Roster Grid (Operations Manager View)
- 4-week calendar grid with worker rows
- Shift code cells color-coded by shift type legend
- Conflict indicators (⚠ double-booked, ✗ rest-period violation, ⚡ overtime alert)
- Bulk assignment toolbar: Select workers → Assign shift → Apply to date range
- Absence overlay toggle (shows absence in roster cells)
- Summary row: headcount per shift per day, coverage % vs. required minimum

#### Screen B: Payroll Run Processing Dashboard
- Run header: Pay period, plant, employee count in run, run status (Draft / Locked / Approved / Sent to Bank)
- Batch status cards: Gross Pay, Total Deductions, Net Pay, Tax Liability, Union Dues — all with period-vs-period variance
- Master payroll table: Employee ID | Name | Dept | Shift | Base Hours | OT Hours | Piece Rate Units | Gross | Deductions | Net | Status | Audit Flag
- Anomaly panel: rows flagged for review (missing punch, negative net pay, >20% variance from last period)
- Control totals reconciliation: Current run vs. Previous run vs. Budget
- Action bar: Lock Run | Generate Payslips | Export Bank File | Submit for Approval

#### Screen C: Time & Attendance Anomaly Resolution Workbench
- Date range filter + Plant/Line/Shift filters
- Anomaly queue table: Worker | Badge | Shift | Expected In | Actual In | Expected Out | Actual Out | Gap Minutes | Anomaly Type | Assigned To | Resolution Status
- Inline resolution panel (right side): Show clock-in photo (if biometric), override fields, reason code dropdown, supervisor attestation checkbox
- Bulk resolution toolbar: Select anomalies → Apply reason code → Batch resolve
- Statistics bar at top: Total anomalies | Resolved today | Pending approval | Blocked (missing data)

#### Screen D: Worker Compliance Heat Map Dashboard
- Plant floor map (SVG schematic, color-filled production bays by compliance %)
- Expiry timeline: scrollable horizontal bar chart, each bar = one certification type, segments = expiring soon / expired / compliant
- Compliance detail table: Worker | Dept | Line | Cert Type | Issued | Expiry | Days Remaining | Status | Action
- Filter: Show only expired | Show only expiring ≤30 days | By certification type | By department
- Bulk renewal action: Select workers → Generate renewal request batch → Assign to training coordinator

---

### DELIVERABLE 4 — CORE INTERACTION FLOWS

Map each flow as **numbered sequential steps**. For each step, state: Actor, System Action, UI State, Business Rule triggered, Error/Exception handling.

#### Flow 1: Worker Shift Swap — Full Approval Chain
From a worker's leave/swap request through supervisor approval, constraint validation, roster update, and notification cascade.

#### Flow 2: End-of-Month Payroll Close with Anomaly Resolution
From timecard lock initiation through anomaly queue, bulk resolution, payroll calculation run, control total review, CFO approval gate, bank file generation, and audit trail sealing.

#### Flow 3: New Hire Onboarding (Shop Floor Worker)
From HR creating the worker record through document collection, badge assignment, biometric enrollment, shift assignment, PPE kit issuance, certification baseline setup, and first-payroll inclusion.

#### Flow 4: Certification Expiry → Role Restriction → Renewal → Reinstatement
From auto-detection of an expiring cert through escalation, assignment restriction enforcement, training enrollment, re-certification recording, and role access reinstatement.

---

### DELIVERABLE 5 — TECH STACK & COMPONENT SPECIFICATIONS

#### 5A — Technology Recommendations
For each layer, recommend the specific library/framework and justify why it is optimal for this factory HRMS context:
- **UI Component Library:** (evaluate: Ant Design, shadcn/ui + Radix, Mantine, AG Grid)
- **Table/Grid Engine:** (evaluate: AG Grid Enterprise, TanStack Table v8, Handsontable)
- **State Management:** (evaluate: Zustand, Redux Toolkit, Jotai, React Query / TanStack Query)
- **Charts/Visualization:** (evaluate: Recharts, Nivo, ECharts, Visx)
- **Date/Time/Shift Logic:** (evaluate: date-fns, Luxon, Temporal API)
- **Offline/PWA Layer:** (evaluate: Workbox, custom Service Worker, TanStack Query offline adapter)
- **PDF Generation:** (evaluate: react-pdf, Puppeteer server-side, PDFKit)
- **Biometric Hardware Bridge:** Describe the WebUSB / WebSerial / REST middleware pattern for connecting fingerprint/RFID hardware

#### 5B — Production-Ready React Components

Provide **complete, runnable, production-quality** code (no truncation, no "// add more here") for each component:

**Component 1: `<WorkforceTable />`**
- TanStack Table v8 + Tailwind CSS
- Columns: Badge # | Photo avatar | Name | Dept | Line | Shift | Grade | Status | Certifications (chip stack) | Last Punch | Actions
- Features: Multi-select with shift-click, column sort (click header), column visibility toggle (gear icon), global search filter, row-level status badge (Active / Probation / Suspended / Terminated) with distinct colors, sticky header, virtualized rows for 2000+ records, export button
- Audit status chips: CLEAN | FLAGGED | PENDING_REVIEW | LOCKED with distinct colors and icons
- Keyboard: Arrow keys navigate rows, Enter opens inspector, Space toggles select

**Component 2: `<ShiftCell />`**
- A single roster grid cell component showing shift code (e.g., "A1", "OFF", "SICK", "OT")
- Color-coded background by shift type
- Conflict badge overlay (⚠ icon, tooltip with rule violated)
- Click to open shift assignment popover
- Drag-and-drop target/source using HTML5 drag events

**Component 3: `<PayrollStatusBadge />`**
- Multi-state badge: DRAFT | CALCULATED | ANOMALY | LOCKED | APPROVED | SENT | REVERSED
- Each state: distinct background color, icon, text label
- Animated pulse on PROCESSING state
- Click → opens audit trail popover showing state transition history with timestamps and actor names

---

## MANDATORY QUALITY CONSTRAINTS

Apply these non-negotiable standards throughout every deliverable:

1. **No lorem ipsum** — all mock data must be realistic factory worker names, realistic department names (Stamping, Assembly Line 1, Paint Shop, Welding Bay, QC Inspection), realistic shift codes (A-shift/B-shift/C-shift or Day/Swing/Night)
2. **Specificity over generality** — every table must show exact column names, not "Column 1". Every form must show exact field labels, not "Field A"
3. **Manufacturing domain accuracy** — all pay rules, shift patterns, compliance certifications, and labor cost metrics must reflect real manufacturing industry standards
4. **ERP interaction fidelity** — flows must reference real-world ERP concepts: effective dating, retroactive recalculation, audit trail sealing, GL journal posting, period close
5. **Code must run** — all React components must be copy-paste ready, with all imports declared, no external dependencies beyond the specified stack (React 18, TanStack Table v8, Tailwind CSS, Lucide React)

---

## OUTPUT FORMAT RULES

- Use `##` for deliverable headings, `###` for sub-sections, `####` for screen/component names
- Use fenced code blocks (` ```tsx `) for all code
- Use markdown tables for all wireframes
- Use numbered lists for all flows
- Do not add conversational filler between sections
- Do not truncate any section — if a component is 200 lines of code, output all 200 lines
- After all 5 deliverables, append a **Dependency Map** showing which modules share data entities and which APIs connect them, formatted as a Mermaid `graph LR` diagram

---

*Prompt Version: 1.0 · Domain: Manufacturing HRMS · Scale: 500–2,000 workers · Prepared for use with Claude Sonnet / GPT-4o / Gemini 1.5 Pro*
