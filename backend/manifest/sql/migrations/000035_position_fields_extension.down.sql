-- Revert extended metadata fields from tbl_position
ALTER TABLE tbl_position
  DROP COLUMN IF EXISTS evaluation_score_standard,
  DROP COLUMN IF EXISTS default_basic_wage_monthly,
  DROP COLUMN IF EXISTS other_name;
