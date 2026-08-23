-- Migration 000064: two independent fixes
--
-- 1. tbl_employment_contract.next_employment_contract_id was seeded (000062) so FDC always points
--    directly at PERMANENT. SuggestNextContract treated that link as authoritative whenever the
--    24-month cap hadn't been reached yet, so every FDC renewal was suggested as an immediate jump
--    to PERMANENT instead of another FDC term. The correct default when a contract type has no
--    explicit next_employment_contract_id is "renew the same type for another period" — the
--    PERMANENT conversion should only be forced by the seniority/cap check (rewritten alongside
--    this migration in contract_renewal_suggestion.go), not by a blanket type-level link. Reset it
--    to NULL so FDC self-renews by default; PROBATION -> FDC is left as-is since that first
--    transition is a real, unconditional onboarding step, not tenure-gated.
UPDATE tbl_employment_contract
SET next_employment_contract_id = NULL,
    next_contract_duration_months = NULL
WHERE code = 'FDC';

-- 2. profile_setting has contract_end_pattern/contract_end_day_threshold (how contract_to gets
--    derived) but nothing about *when to alert* HR that a contract is coming due. Add a
--    tenant-configurable lead time, positioned next to the other contract-end fields.
ALTER TABLE profile_setting
  ADD COLUMN IF NOT EXISTS contract_expiry_alert_days SMALLINT NOT NULL DEFAULT 15;
