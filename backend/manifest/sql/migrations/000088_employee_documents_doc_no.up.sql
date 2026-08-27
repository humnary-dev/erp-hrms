-- Document Upload OCR auto-detect (todos/Document_Upload_OCR_Auto_Detect_backend_frontend.md) —
-- captures the document number (ID card no / passport no / NSSF card no / …) that the OCR detect
-- step suggests and the uploader confirms. Nullable: existing rows and non-ID doc types
-- (bank-proof, education, …) have no document number, and detection may not find one.
ALTER TABLE employee_documents
  ADD COLUMN IF NOT EXISTS doc_no VARCHAR(80);