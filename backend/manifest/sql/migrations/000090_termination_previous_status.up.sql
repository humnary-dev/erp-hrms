-- Capture employees.employee_status at termination time so Reinstate can restore PROBATION/SUSPENDED/etc.
-- instead of always flipping back to ACTIVE.

ALTER TABLE tbl_termination
  ADD COLUMN IF NOT EXISTS previous_status VARCHAR(20);
