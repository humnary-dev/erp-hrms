-- 000078 named this column default_overtime_basic_wage_monthly (matching the task doc's initial
-- wording); the actual requester asked for default_overtime_wage_per_hour instead. 000078 was
-- already applied to this dev DB by the time that correction came in, so fix it forward with a
-- rename rather than editing an already-applied migration's up.sql in place.
ALTER TABLE tbl_grade
  RENAME COLUMN default_overtime_basic_wage_monthly TO default_overtime_wage_per_hour;
