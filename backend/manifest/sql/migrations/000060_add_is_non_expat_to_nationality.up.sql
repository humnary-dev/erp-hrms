ALTER TABLE tbl_nationality ADD COLUMN IF NOT EXISTS is_non_expat BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE tbl_nationality SET is_non_expat = TRUE WHERE iso_code = 'KH' OR name ILIKE '%Cambod%';

ALTER TABLE employees ADD COLUMN IF NOT EXISTS is_non_expat BOOLEAN NOT NULL DEFAULT TRUE;
