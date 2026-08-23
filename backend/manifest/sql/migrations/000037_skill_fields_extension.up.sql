-- Add extended metadata fields to tbl_skill
ALTER TABLE tbl_skill
  ADD COLUMN IF NOT EXISTS other_name VARCHAR(120),
  ADD COLUMN IF NOT EXISTS default_skill_bonus NUMERIC(12,2);
