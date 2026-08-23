-- Personal & PII tab redesign (todos/Personal_PII_Tab_Redesign_backend.md) — issued_date sits next
-- to the existing expiry_date; both become caller-required at the API layer (DocumentUploadReq),
-- not a DB NOT NULL, since existing rows only ever populated expiry_date.
ALTER TABLE employee_documents
  ADD COLUMN IF NOT EXISTS issued_date DATE;
