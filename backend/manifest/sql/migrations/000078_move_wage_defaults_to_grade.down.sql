ALTER TABLE tbl_position
  ADD COLUMN IF NOT EXISTS default_basic_wage_monthly NUMERIC(12,2) NULL;

ALTER TABLE tbl_grade
  DROP COLUMN IF EXISTS default_basic_wage_monthly,
  DROP COLUMN IF EXISTS default_overtime_basic_wage_monthly;
