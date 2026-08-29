ALTER TABLE employees
  DROP COLUMN IF EXISTS national_id_expiry,
  DROP COLUMN IF EXISTS place_of_birth;
