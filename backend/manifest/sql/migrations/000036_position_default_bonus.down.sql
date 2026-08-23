-- Revert default_position_bonus column from tbl_position
ALTER TABLE tbl_position
  DROP COLUMN IF EXISTS default_position_bonus;
