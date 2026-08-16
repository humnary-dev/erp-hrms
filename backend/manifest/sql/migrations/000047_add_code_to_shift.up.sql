-- Migration 000047: Add code column to tbl_shift

ALTER TABLE tbl_shift
  ADD COLUMN IF NOT EXISTS code VARCHAR(30);

CREATE UNIQUE INDEX IF NOT EXISTS idx_shift_tenant_code ON tbl_shift(tenant_id, code) WHERE code IS NOT NULL;
