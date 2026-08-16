-- Migration 000047 down: Drop code column from tbl_shift

DROP INDEX IF EXISTS idx_shift_tenant_code;

ALTER TABLE tbl_shift
  DROP COLUMN IF EXISTS code;
