-- Attach the generated "Last Contract Report" PDF to its contract row
-- (todos/Last_Contract_Report_Attach_To_Contract_History_backend_frontend.md). When a contract
-- report is generated (Actions dropdown -> Last Contract Report, or a Contract History row's
-- Preview), the merged PDF's storage key + hash are recorded here so the report can be re-served
-- as that contract's preview without regenerating from scratch. All nullable: existing contracts
-- and contracts that have never been printed have no attached report.
ALTER TABLE tbl_employee_contract
  ADD COLUMN IF NOT EXISTS report_file_url      TEXT,
  ADD COLUMN IF NOT EXISTS report_file_hash     VARCHAR(64),
  ADD COLUMN IF NOT EXISTS report_generated_at  TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS report_generated_by  UUID REFERENCES users(id);