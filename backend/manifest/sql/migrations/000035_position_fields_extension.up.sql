-- Add extended metadata fields to tbl_position
ALTER TABLE tbl_position
  ADD COLUMN IF NOT EXISTS other_name VARCHAR(120),
  ADD COLUMN IF NOT EXISTS default_basic_wage_monthly NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS evaluation_score_standard NUMERIC(8,2);
