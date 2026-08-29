-- Add Employee Wizard onboarding fields: place of birth and national ID expiry date.
ALTER TABLE employees
  ADD COLUMN IF NOT EXISTS national_id_expiry DATE,
  ADD COLUMN IF NOT EXISTS place_of_birth VARCHAR(255);
