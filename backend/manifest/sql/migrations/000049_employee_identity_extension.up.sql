-- Personal & PII tab redesign (todos/Personal_PII_Tab_Redesign_backend.md) — identity, emergency
-- contact, and education fields the frontend already had placeholders for but no backend column
-- ever backed (marital_status/education_degree were hardcoded to always-empty on the Employee type).
ALTER TABLE employees
  ADD COLUMN IF NOT EXISTS nssf_no VARCHAR(20),
  ADD COLUMN IF NOT EXISTS marital_status VARCHAR(20),
  ADD COLUMN IF NOT EXISTS emergency_contact_relationship VARCHAR(40),
  ADD COLUMN IF NOT EXISTS education_school_name VARCHAR(120),
  ADD COLUMN IF NOT EXISTS education_degree VARCHAR(80),
  ADD COLUMN IF NOT EXISTS education_field_of_study VARCHAR(80),
  ADD COLUMN IF NOT EXISTS education_graduation_date DATE;
