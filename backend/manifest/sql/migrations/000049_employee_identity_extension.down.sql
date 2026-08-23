ALTER TABLE employees
  DROP COLUMN IF EXISTS education_graduation_date,
  DROP COLUMN IF EXISTS education_field_of_study,
  DROP COLUMN IF EXISTS education_degree,
  DROP COLUMN IF EXISTS education_school_name,
  DROP COLUMN IF EXISTS emergency_contact_relationship,
  DROP COLUMN IF EXISTS marital_status,
  DROP COLUMN IF EXISTS nssf_no;
