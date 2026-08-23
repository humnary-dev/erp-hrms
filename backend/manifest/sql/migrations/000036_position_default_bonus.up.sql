-- Add default_position_bonus column to tbl_position
ALTER TABLE tbl_position
  ADD COLUMN IF NOT EXISTS default_position_bonus NUMERIC(12,2);
