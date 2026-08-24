# Print Evaluation Cards — Generate PDF Report & Display in PDF Viewer

**Source:** User request, 2026-08-24. User requested: "create task evaluation card report use pdf viewer, every employee card separate by page. task store todos folder"

**Status:** Open — not started. Task/spec only; no implementation yet. (Under AGENTS.md Rule 7, this task is created for user review first before execution.)

---

## Ask

Instead of rendering a client-side HTML modal preview for printing, the "Print Evaluation Cards" action on the Contract Evaluation Board should generate a single unified **PDF report** containing all evaluation cards for the selected employees (each card on its own page). The generated PDF should then be displayed in the application's built-in `PdfViewerModal` to allow viewing, downloading, and printing.

## Current State

- **HTML Print Preview**: The board currently opens a modal (`isPrintModalOpen`) that shows a single mock HTML evaluation card (for "Sokha Chan") and triggers a browser `window.print()` call.
- **PDF Viewer Component**: There is a robust, ready-to-use `PdfViewerModal` in `frontend/src/components/ui/PdfViewerModal.tsx` that supports embedding PDFs in an iframe and handles print/download.
- **PDF Conversion Utility**: The backend `pdfconvert` package (`backend/utility/pdfconvert/pdfconvert.go`) converts files to PDF using headless LibreOffice, but currently restricts input file extensions to `.doc`, `.docx`, and `.odt`.

## Recommended Solution

### 1. Backend: HTML-to-PDF Conversion & Endpoint
- **Enable HTML PDF Conversion**: Update `pdfconvert.ToPDF` in `backend/utility/pdfconvert/pdfconvert.go` to accept `.html` as a valid source extension in its guard check.
- **Create Print API Endpoint**: Add a new API route `POST /contracts/evaluations/print-pdf` (defined in `backend/api/v1/workforce/contract_evaluations.go` and implemented in `position_compensation_evaluations.go`):
  - Accepts a request payload containing a list of `employee_ids`.
  - Queries database tables (`employees`, `tbl_contract_evaluation`, `tbl_employee_contract`, `tbl_disciplinary`) to load evaluation fields for each worker.
  - Dynamically builds a single combined HTML string containing the bilingual Evaluation Card layout for each selected employee, using CSS page breaks (`<div style="page-break-after: always;">...</div>`) between each card to ensure they print on separate sheets.
  - Converts the compiled HTML to a single PDF using `pdfconvert.ToPDF`, uploads the PDF file to S3, and returns a short-lived presigned download URL.

### 2. Frontend: Integrate with PDF Viewer
- **Add Mutation Hook**: Create a React Query mutation hook `usePrintEvaluationCardsMutation` in `frontend/src/hooks/useContractEvaluations.ts` that posts to the new endpoint.
- **Trigger Print Preview**:
  - In `ContractEvaluationBoard.tsx`, when the user clicks the "Print Evaluation Cards" button, call the mutation passing the `selectedEmpIds` list.
  - Open the `PdfViewerModal` in a loading state while the PDF is generating.
  - Once the presigned URL is returned, render the PDF inside the `PdfViewerModal` frame for preview and printing.

## Verification

- [ ] Select multiple employees and click "Print Evaluation Cards"; the `PdfViewerModal` opens in a loading state.
- [ ] Once resolved, the PDF viewer renders a multi-page PDF document containing one evaluation card per page.
- [ ] Each page contains the correct dynamic data matching the selected worker (Name, Code, Department, Salary, Expiry, Attendance, Disciplinary count).
- [ ] The "Print" and "Download" buttons in the PDF viewer toolbar work correctly.
- [ ] TypeScript compilation (`npx tsc --noEmit`) and ESLint pass with 0 errors.
