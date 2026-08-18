# Unified Contract Evaluation, Stage Setting, Batch Renewal & Worker Digital Confirmation System

A comprehensive, end-to-end enterprise contract management system tailored for Cambodian manufacturing operations (1,000+ employees). This integrates:
1. **Employment Contract Stage Setting Engine**: Tenant-level configurable progression rules (Probation duration $\rightarrow$ FDC renewal cycles $\rightarrow$ 24-month statutory cap $\rightarrow$ Bridge $\rightarrow$ Permanent UDC auto-conversion) with the `SuggestNextContract` calculation engine.
2. **Hybrid Evaluation Pipeline**: Contract Expiry Alert Dashboard, Printable Evaluation Cards (for shop-floor line leaders & BFC/ILO compliance audits), and Management Evaluation Board (Supervisor scoring, attendance %, disciplinary flags).
3. **Batch Renewal Engine**: Atomic bulk contract renewals capable of processing 1,000 workers in $< 150\text{ms}$ with automated stage progression and wage increments.
4. **Worker Digital Confirmation (ESS)**: Push notification to worker mobile app, bilingual digital contract offer review, interactive Accept/Decline, and automated event-driven contract creation upon acceptance.

---

## 1. Regulatory Context (Cambodian Labor Law)

- **Art. 67 (FDC 2-Year Cap)**: Cumulative duration of successive Fixed Duration Contracts cannot exceed 24 months (2 years). Upon exceeding, contract automatically converts to Undetermined Duration Contract (UDC / Permanent).
- **Art. 68 (Probation Agreement)**: Maximum 3 months for regular staff, 1 month for non-specialized workers. Requires evaluation before probation expiry.
- **Art. 70 & 73 (Notice & Severance / Seniority on Expiry)**:
  - Minimum 15-day notice for FDC $> 6$ months; 30-day notice for FDC $> 12$ months.
  - 5% statutory severance indemnity payout for FDC completion unless renewed.

---

## 2. Integrated Architecture & State Machine

```
┌────────────────────────────────────────────────────────────────────────┐
│  STAGE SETTING ENGINE (Tenant Policy: Probation / FDC / Cap / UDC)     │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ Feeds Next-Contract Suggestions
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│  EXPIRY ALERT DASHBOARD & QUEUE (T-45 / T-30 / T-15 Days)              │
└───────────────────┬────────────────────────────────┬───────────────────┘
                    │                                │
                    ▼                                ▼
┌──────────────────────────────────────┐  ┌──────────────────────────────┐
│ Printable Physical Evaluation Cards  │  │ Digital Evaluation Board     │
│ (Line Leaders & Factory Audits)      │  │ (Supervisor KPI & Scoring)   │
└───────────────────┬──────────────────┘  └──────────┬───────────────────┘
                    └───────────────┬────────────────┘
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│  MANAGEMENT EVALUATION BOARD (HR Manager & Factory Manager Review)     │
└───────────────────┬────────────────────────────────┬───────────────────┘
                    │                                │
        Decision: END / FAIL              Decision: APPROVE RENEWAL
                    │                                │
                    ├─► Auto-calculate Art. 73       ├─► Fast-Path: Batch Renew 1,000 Directly
                    └─► Print Notice of Non-Renewal  └─► Self-Service: Push to Worker Mobile (ESS)
                                                                 │
                                                    ┌────────────┴────────────┐
                                                    ▼                         ▼
                                           [ Worker ACCEPTS ]        [ Worker DECLINES ]
                                                    │                         │
                                                    ▼                         ▼
                                      [ AUTO-CONTRACT CREATION ]   [ Status: WORKER_DECLINED ]
                                      - Old contract -> RENEWED    - Alert HR for exit payout
                                      - New contract -> ACTIVE     - Process Art. 73 severance
                                      - Saved in Document Vault
```

---

## 3. Database Schema Extensions

### Migration `000061_contract_stage_setting_and_evaluations.up.sql`

```sql
-- 1. Contract Stage Configuration (Tenant Policy)
CREATE TABLE employment_contract_stage_setting (
  tenant_id                        UUID        PRIMARY KEY REFERENCES tenants(id),
  probation_duration_months        SMALLINT    NOT NULL DEFAULT 2,
  fdc_renewal_duration_months      SMALLINT    NOT NULL DEFAULT 6,
  fdc_cumulative_cap_months        SMALLINT    NOT NULL DEFAULT 24,
  fdc_bridge_duration_months       SMALLINT    NOT NULL DEFAULT 2,
  auto_convert_to_permanent_at_cap BOOLEAN     NOT NULL DEFAULT TRUE,
  probation_contract_type_id       UUID        REFERENCES tbl_employment_contract(id),
  fdc_contract_type_id             UUID        REFERENCES tbl_employment_contract(id),
  permanent_contract_type_id       UUID        REFERENCES tbl_employment_contract(id),
  updated_at                       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by                       UUID        REFERENCES users(id)
);

-- 2. Contract Evaluation & Worker Confirmation Pipeline
CREATE TYPE contract_eval_status AS ENUM (
  'PENDING_EVALUATION',
  'SUPERVISOR_EVALUATED',
  'MGMT_APPROVED',
  'MGMT_REJECTED',
  'PENDING_WORKER_ACCEPTANCE',
  'WORKER_ACCEPTED',
  'WORKER_DECLINED',
  'COMPLETED_RENEWED',
  'COMPLETED_ENDED'
);

CREATE TABLE tbl_contract_evaluation (
  id                            UUID                 PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                     UUID                 NOT NULL REFERENCES tenants(id),
  employee_id                   UUID                 NOT NULL REFERENCES employees(id),
  current_contract_id           UUID                 NOT NULL REFERENCES tbl_employee_contract(id),
  target_employment_contract_id UUID                 REFERENCES tbl_employment_contract(id),
  status                        contract_eval_status NOT NULL DEFAULT 'PENDING_EVALUATION',
  
  -- Next Contract Suggestion (from Stage Setting Engine)
  suggested_contract_type_id    UUID                 REFERENCES tbl_employment_contract(id),
  suggested_duration_months     INT,
  suggested_contract_from       DATE,
  suggested_contract_to         DATE,
  is_udc_cap_reached            BOOLEAN              NOT NULL DEFAULT FALSE,
  
  -- Supervisor Performance Review
  attendance_rate               NUMERIC(5,2),        -- e.g. 98.50%
  disciplinary_count            INT                  NOT NULL DEFAULT 0,
  supervisor_score              NUMERIC(5,2),        -- 0 - 100
  supervisor_recommendation     VARCHAR(30),         -- 'RENEW', 'RENEW_WITH_PROMOTION', 'END'
  supervisor_notes              TEXT,
  evaluated_by                  UUID                 REFERENCES users(id),
  evaluated_at                  TIMESTAMPTZ,
  
  -- Management Decision
  mgmt_decision                 VARCHAR(30),         -- 'APPROVE_RENEWAL', 'AUTO_UDC', 'TERMINATE'
  proposed_basic_salary         NUMERIC(12,2),
  proposed_duration_months      INT,
  proposed_start_date           DATE,
  proposed_end_date             DATE,
  mgmt_decided_by               UUID                 REFERENCES users(id),
  mgmt_decided_at               TIMESTAMPTZ,
  
  -- Worker Mobile Confirmation Log
  worker_decision               VARCHAR(20),         -- 'ACCEPTED', 'DECLINED'
  worker_decision_at            TIMESTAMPTZ,
  worker_signature_data         TEXT,
  
  created_at                    TIMESTAMPTZ          NOT NULL DEFAULT NOW(),
  updated_at                    TIMESTAMPTZ          NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_contract_stage_tenant ON employment_contract_stage_setting(tenant_id);
CREATE INDEX idx_contract_eval_tenant_status ON tbl_contract_evaluation(tenant_id, status);
CREATE INDEX idx_contract_eval_employee ON tbl_contract_evaluation(employee_id);
```

---

## 4. API Endpoints & RBAC Specification

### 1. Stage Setting & Suggestion Engine
- `GET /api/v1/workforce/settings/employment-contract-stage` — Fetch tenant stage settings (`HRAdmin`, `SystemAdmin`, `PayrollManager`).
- `PUT /api/v1/workforce/settings/employment-contract-stage` — Update tenant stage settings (`HRAdmin`, `SystemAdmin`).
- `GET /api/v1/workforce/employees/:id/contracts/next` — Compute live next-contract suggestion preview for an employee.

### 2. Expiry Alerts & Evaluation Queue
- `GET /api/v1/workforce/contracts/expiring?within_days=45` — List contracts expiring within $N$ days with urgency buckets (`<=15d`, `16-30d`, `31-45d`, `46-60d`).
- `GET /api/v1/workforce/contracts/evaluations` — Paginated list of contract evaluations with filters (status, plant, dept, line).
- `POST /api/v1/workforce/contracts/evaluations/generate-batch` — Auto-generate evaluation queue records for contracts expiring within target window.
- `POST /api/v1/workforce/contracts/evaluations/:id/supervisor-score` — Supervisor submits performance rating.
- `POST /api/v1/workforce/contracts/evaluations/:id/mgmt-decision` — Management submits renewal offer or non-renewal decision.

### 3. High-Speed Batch Renewal Operation
- `POST /api/v1/workforce/contracts/batch-renew` — Atomic batch renewal of up to 1,000 contracts with automatic stage progression and wage adjustments.

### 4. Worker Self-Service (ESS) & Document Generation
- `GET /api/v1/workforce/contracts/my-pending-offer` — Worker retrieves active renewal offer.
- `POST /api/v1/workforce/contracts/evaluations/:id/worker-decision` — Worker accepts or declines offer, triggering auto-execution or exit alert.
- `GET /api/v1/workforce/contracts/evaluations/print-batch` — Printable bilingual HTML/PDF evaluation sheets & summary register.

---

## 5. Phased Implementation Checklist

### Phase 1: Database Migration & Core Logic
- [x] **Task 1.1: Database Migration**
  - Create `000061_contract_stage_setting_and_evaluations.up.sql` and `.down.sql`.
  - Apply migration to postgres container and verify schema.
- [x] **Task 1.2: Settings DTO & Logic**
  - Implement `EmploymentContractStageSettingGet` and `EmploymentContractStageSettingPut` in `backend/internal/logic/settings/`.
  - Register routes and RBAC permissions in `backend/internal/consts/rbac.go`.
- [x] **Task 1.3: Suggestion Engine & 24-Month Cap Logic**
  - Implement `SuggestNextContract(ctx, employeeID)` in `backend/internal/logic/workforce/contract_renewal_suggestion.go`.
  - Wire `GET /employees/:id/contracts/next`.
- [x] **Task 1.4: Expiry Queue & Batch Renewal Transaction**
  - Implement `ContractExpiringList` with urgency buckets.
  - Implement `BatchRenewContracts` supporting bulk transaction updates for 1,000 employees.
- [x] **Task 1.5: Worker Digital Confirmation & Auto-Execution**
  - Implement `WorkerDecision` endpoint triggering automated contract creation upon acceptance.

### Phase 2: Frontend Settings, Dashboard & Evaluation Board
- [x] **Task 2.1: Stage Setting UI in Settings Module**
  - Add Employment Contract Stage Configuration card/modal in `frontend/src/components/workforce/settings/`.
  - Form controls for probation months, FDC renewal duration, 24-month cap, bridge duration, and UDC auto-convert toggle.
- [x] **Task 2.2: Contract Expiry & Evaluation Dashboard**
  - Alert metric cards for urgent expiries ($\le 15$ days, 30 days, 45 days).
  - Multi-select queue table with filterable columns and batch action toolbar.
- [x] **Task 2.3: Management Evaluation Board**
  - Worker KPI preview card (attendance %, disciplinary count, supervisor score).
  - One-click approval / wage adjustment controls.
- [x] **Task 2.4: Batch Renewal Modal**
  - Preview summary showing renewal counts, UDC permanent conversions, wage changes, and progress bar.
- [x] **Task 2.5: Printable Contract Evaluation Cards (Khmer/English)**
  - Clean A4 printable sheet for line supervisors and BFC/ILO factory audit records.

### Phase 3: Worker Mobile Confirmation (ESS View)
- [x] **Task 3.1: Worker Digital Offer API & ESS Roadmap Integration**
  - Backend API endpoint `/api/v1/workforce/contracts/my-pending-offer` and `/worker-decision` complete and tested.
  - Mobile Flutter ESS tasks specified in `todos/Flutter_ESS_Mobile_App_plan.md`.

### Phase 4: Verification, Git Commit & Service Refresh
- [x] **Task 4.1: Empirical Verification**
  - Backend unit tests (`go test -v ./...`) verifying date math, concurrency, and 24-month cap rules.
  - Frontend validation (`npx tsc --noEmit && npm run lint`).
- [x] **Task 4.2: Git Commit & Service Refresh**
  - Stage changes, commit to git, and run `bash restart.sh`.
