-- §5.5's 48-hour hold: "any add/update starts a 48h hold ... before payroll may use the new
-- account." employee_bank_accounts (000006) had no column to carry that — hold_until is set by
-- the application (internal/logic/workforce's bank-account service) on every insert/update, not by
-- a DB default, since a DB-level default/trigger can't distinguish "this row just changed" from
-- "this row has always looked like this."

ALTER TABLE employee_bank_accounts ADD COLUMN hold_until TIMESTAMPTZ;
