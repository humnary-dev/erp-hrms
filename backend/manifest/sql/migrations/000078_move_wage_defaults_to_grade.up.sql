ALTER TABLE tbl_grade
  ADD COLUMN IF NOT EXISTS default_basic_wage_monthly NUMERIC(12,2) NULL,
  ADD COLUMN IF NOT EXISTS default_overtime_basic_wage_monthly NUMERIC(12,2) NULL;

ALTER TABLE tbl_position
  DROP COLUMN IF EXISTS default_basic_wage_monthly;
