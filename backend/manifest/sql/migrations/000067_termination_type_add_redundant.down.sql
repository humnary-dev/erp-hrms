-- Reverting narrows the CHECK back to the original 3 values. Only safe if no REDUNDANT rows
-- exist yet — matches this repo's usual down-migration convention of not attempting a data
-- migration on rollback.
ALTER TABLE tbl_termination DROP CONSTRAINT tbl_termination_termination_type_check;
ALTER TABLE tbl_termination ADD CONSTRAINT tbl_termination_termination_type_check
  CHECK (termination_type IN ('RESIGNED', 'TERMINATED', 'ABANDONMENT'));
