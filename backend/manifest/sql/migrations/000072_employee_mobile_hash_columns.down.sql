DROP INDEX IF EXISTS idx_employees_mobile_secondary_hash;
DROP INDEX IF EXISTS idx_employees_mobile_primary_hash;

ALTER TABLE employees
  DROP COLUMN IF EXISTS mobile_secondary_hash,
  DROP COLUMN IF EXISTS mobile_primary_hash;
