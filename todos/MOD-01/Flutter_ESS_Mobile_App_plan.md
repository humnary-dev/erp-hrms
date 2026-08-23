# Flutter Employee Self-Service (ESS) Mobile App — Contract Confirmation & ESS Roadmap

## Overview
This document specifies the mobile ESS (Employee Self-Service) requirements for factory workers, starting with the **Digital Contract Renewal Confirmation** module.

---

## 1. Digital Contract Renewal Confirmation Module (Phase: Next)

### User Story
As a factory worker, when my contract is up for renewal and approved by management:
1. I receive a push notification on my mobile app in Khmer and English.
2. I can view my proposed renewal terms:
   - Position & Department
   - Contract Type (e.g. FDC 1-Year or Permanent UDC)
   - New Basic Wage (including any wage increase)
   - Effective Start Date and End Date
3. I can review the statutory benefits (NSSF, Annual Leave, Severance) and sign digitally.
4. If I tap **"Accept & Sign Digital Contract"**:
   - The contract is instantly created and activated in the ERP backend.
   - A signed PDF copy is automatically accessible in my mobile Document Vault.
5. If I tap **"Decline / Resign at Contract End"**:
   - Status updates to `WORKER_DECLINED`.
   - HR & Payroll receive an immediate task alert to prepare statutory Art. 73 severance and exit documentation.

---

## 2. Flutter Mobile UI / Screen Specifications

### Screen A: Contract Offer Notification & Summary Card
- **Header**: Factory Logo, Employee Code, Khmer/English Name.
- **Badge**: `Renewal Offer Ready (ការផ្តល់ជូនបន្តកិច្ចសន្យា)`.
- **Contract Details Cards**:
  - `Contract Type`: e.g. "Fixed Duration Contract (FDC 12 Months)" or "Undetermined Duration Contract (UDC Permanent)".
  - `Period`: `01-Apr-2026` to `31-Mar-2027`.
  - `Proposed Basic Salary`: `$245.00 / month` (highlighted if increased).
  - `Working Shift & Location`: Factory Plant 1 / Sewing Line 3.

### Screen B: Digital Signature & Confirmation Sheet
- **Terms & Conditions Accordion**: Standard factory employment agreement terms in Khmer and English.
- **Canvas Signature Box**: Worker draws their digital signature on screen.
- **Action Buttons**:
  - **`[ ✍️ Accept & Sign Contract ]`** (Primary Green Button).
  - **`[ ✕ Decline Offer ]`** (Secondary Outline Button with confirmation dialog).

---

## 3. Flutter Client API Integration

- **`GET /api/v1/workforce/contracts/my-pending-offer`**: Fetches the worker's active `PENDING_WORKER_ACCEPTANCE` evaluation record.
- **`POST /api/v1/workforce/contracts/evaluations/:id/worker-decision`**:
  ```json
  {
    "decision": "ACCEPTED", // or "DECLINED"
    "signature_data": "data:image/png;base64,..."
  }
  ```

---

## 4. Future ESS Modules Roadmap
1. **Biometric Attendance & Overtime Check**: Daily punch-in/out logs, OT hours approved, and late-in penalty preview.
2. **Digital Payslip (Bilingual)**: Monthly earnings, NSSF deductions, seniority bonus, and net salary payout breakdown with download to PDF.
3. **Leave Request & Balance**: Annual leave balance, special leave, sick leave application with attachment upload.
4. **Document Vault**: Download copy of National ID, Health Clearance, Labor Book, and active contracts.
