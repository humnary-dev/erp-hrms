-- Revert extended metadata fields from tbl_skill
ALTER TABLE tbl_skill
  DROP COLUMN IF EXISTS default_skill_bonus,
  DROP COLUMN IF EXISTS other_name;
