# Contract Evaluation, Expiry Alert Dashboard, Batch Renewal & Worker Digital Confirmation System

A hybrid enterprise system for Cambodian garment manufacturing that combines:
1. **Physical & Administrative Operations (Approach 1)**: Contract Expiry Alerts, Printable Evaluation Cards/Reports, and Batch Contract Rollover/Renewal Operations.
2. **Digital Self-Service & Event-Driven Approvals (Approach 2)**: Supervisor digital scoring, Management Evaluation Board, Worker Mobile (ESS) Acceptance/Decline, and Automated Contract Execution.

---

## 1. Regulatory Context (Cambodian Labor Law)

- **Art. 67 (FDC 2-Year Cap)**: Cumulative duration of successive Fixed Duration Contracts cannot exceed 24 months (2 years). Upon exceeding, contract automatically converts to Undetermined Duration Contract (UDC / Permanent).
- **Art. 68 (Probation Agreement)**: Maximum 3 months for regular staff, 1 month for non-specialized workers. Requires evaluation before probation expiry.
- **Art. 70 & 73 (Notice & Severance / Seniority on Expiry)**:
  - Minimum 15-day notice for FDC $> 6$ months; 30-day notice for FDC $> 12$ months.
  - 5% statutory severance indemnity payout for FDC completion unless renewed.

---

## 2. Architecture & State Machine

```
[ T-45 Days Expiry Alert ]
           │
           ▼
[ Evaluation Queue Created ] ───► [ Print Physical Evaluation Cards (BFC/ILO Audits) ]
           │
           ▼
[ Supervisor Scoring & Performance Review ]
           │
           ▼
[ Management Evaluation Board (HR Manager / Factory Manager) ]
           │
    ┌──────┴──────────────────────────────────────┐
    ▼                                             ▼
[ Decision: END CONTRACT / FAIL ]         [ Decision: APPROVE RENEWAL ]
    │                                             │
    ├─► Auto-calculate Art. 73 Severance          ├─► Direct Batch Renew (Instant)
    └─► Print Non-Renewal Notice                  └─► Push Offer to Worker Mobile (ESS)
                                                          │
                                         ┌────────────────┴────────────────┐
                                         ▼                                 ▼
                               [ Worker ACCEPTS ]                 [ Worker DECLINES ]
                                         │                                 │
                                         ▼                                 ▼
                          [ AUTOMATIC CONTRACT EXECUTION ]       [ Status: WORKER_DECLINED ]
                          - Old contract -> RENEWED              - Alert HR for exit payout
                          - New contract -> ACTIVE               - Process final settlement
                          - Audit trail & Document Vault
```

---

## 3. Database Schema Extensions

### Migration `000061_contract_evaluations_and_batch_renew.up.sql`

```sql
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
  id                          UUID                 PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                   UUID                 NOT NULL REFERENCES tenants(id),
  employee_id                 UUID                 NOT NULL REFERENCES employees(id),
  current_contract_id         UUID                 NOT NULL REFERENCES tbl_employee_contract(id),
  target_employment_contract_id UUID               REFERENCES tbl_employment_contract(id),
  status                      contract_eval_status NOT NULL DEFAULT 'PENDING_EVALUATION',
  
  -- Performance Metrics Snapshot
  attendance_rate             NUMERIC(5,2),        -- e.g. 98.50%
  disciplinary_count          INT NOT NULL DEFAULT 0,
  supervisor_score            NUMERIC(5,2),        -- 0 - 100
  supervisor_recommendation   VARCHAR(30),         -- 'RENEW', 'RENEW_WITH_PROMOTION', 'END'
  supervisor_notes            TEXT,
  evaluated_by                UUID REFERENCES users(id),
  evaluated_at                TIMESTAMPTZ,
  
  -- Management Decision
  mgmt_decision               VARCHAR(30),         -- 'APPROVE_RENEWAL', 'AUTO_UDC', 'TERMINATE'
  proposed_basic_salary       NUMERIC(12,2),
  proposed_duration_months    INT,
  proposed_start_date         DATE,
  proposed_end_date           DATE,
  mgmt_decided_by             UUID REFERENCES users(id),
  mgmt_decided_at             TIMESTAMPTZ,
  
  -- Worker Acceptance Log
  worker_decision             VARCHAR(20),         -- 'ACCEPTED', 'DECLINED'
  worker_decision_at          TIMESTAMPTZ,
  worker_signature_data       TEXT,
  
  created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_contract_eval_tenant_status ON tbl_contract_evaluation(tenant_id, status);
CREATE INDEX idx_contract_eval_employee ON tbl_contract_evaluation(employee_id);
```

---

## 4. API Endpoints Specification

### 1. Contract Expiry & Evaluation Management
- `GET /api/v1/workforce/contracts/expiring` — List expiring contracts within $N$ days (filters: plant, dept, urgency tier).
- `GET /api/v1/workforce/contracts/evaluations` — List contract evaluations in queue.
- `POST /api/v1/workforce/contracts/evaluations/generate-batch` — Auto-generate evaluation batch for contracts expiring in 45 days.
- `POST /api/v1/workforce/contracts/evaluations/:id/supervisor-score` — Supervisor submits performance review.
- `POST /api/v1/workforce/contracts/evaluations/:id/mgmt-decision` — HR Manager / Factory Manager submits renewal offer or termination decision.

### 2. Batch Renewal Engine
- `POST /api/v1/workforce/contracts/batch-renew` — Atomic batch renewal of up to 1,000 contracts with 24-month cap validation and automatic UDC conversion.

### 3. Worker Digital Confirmation (ESS)
- `GET /api/v1/workforce/contracts/my-pending-offer` — Worker fetches current renewal offer.
- `POST /api/v1/workforce/contracts/evaluations/:id/worker-decision` — Worker accepts or declines offer, triggering automatic contract creation.

### 4. Printable Evaluation Cards & Reports
- `GET /api/v1/workforce/contracts/evaluations/print-batch` — Generates formatted bilingual PDF/HTML evaluation cards and summary review register.

---

## 5. Micro-Task Breakdown

### Phase 1: Backend Database & Expiry/Batch Engine
- [ ] **Task 1.1: Database Migration & Models**
  - Create `000061_contract_evaluations_and_batch_renew.up.sql` and `.down.sql`.
  - Add models and RLS policies for `tbl_contract_evaluation`.
- [ ] **Task 1.2: Expiry Pipeline & 24-Month Cap Logic**
  - Implement `ContractExpiringList` with urgency buckets (`<=15d`, `16-30d`, `31-45d`, `46-60d`).
  - Implement cumulative duration calculator for Cambodian Labor Law Art. 67 compliance.
- [ ] **Task 1.3: Atomic Batch Renewal Endpoint**
  - Implement `BatchRenewContracts` supporting bulk transaction updates for 1,000 employees.
- [ ] **Task 1.4: Worker Confirmation & Event-Driven Auto-Renewal**
  - Implement `WorkerDecision` endpoint that executes auto-renewal when worker clicks "Accept".

### Phase 2: Frontend Management Board & Printable Evaluation Cards
- [ ] **Task 2.1: Contract Expiry & Evaluation Dashboard**
  - Expiry alert metric cards (Urgent $\le 15$ days, 30 days, 45 days).
  - Filterable multi-select queue table with bulk action toolbar.
- [ ] **Task 2.2: Management Evaluation Board**
  - Review worker KPI cards (attendance %, disciplinary count, supervisor score).
  - Quick approval and wage adjustment controls.
- [ ] **Task 2.3: Batch Renewal Execution Modal**
  - Summary preview with automatic UDC conversion counts, wage calculations, and progress bar.
- [ ] **Task 2.4: Printable Contract Evaluation Cards (Khmer/English)**
  - Clean A4 printable component for shop-floor evaluation sheets and compliance records.

### Phase 3: Worker Mobile Confirmation (ESS View)
- [ ] **Task 3.1: Worker Self-Service Renewal Modal / View**
  - Bilingual renewal offer sheet with contract terms, duration, and new basic salary.
  - Interactive "Accept & Sign Digital Contract" and "Decline" actions with instant auto-execution.

### Phase 4: Review, Testing & Git Commit
- [ ] **Task 4.1: Empirical Verification**
  - Unit tests for batch renewal concurrency, 24-month cap, and date math (`go test -v ./...`).
  - Frontend type safety and linting (`npx tsc --noEmit && npm run lint`).
- [ ] **Task 4.2: Git Commit & Service Refresh**
  - Stage, commit, and run `bash restart.sh`.
