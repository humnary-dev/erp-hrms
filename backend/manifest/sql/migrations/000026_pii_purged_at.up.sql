-- §8: "active records kept indefinitely; terminated records retained 7 years then purged per
-- statutory requirement". pii_purged_at records when internal/logic/workforce/pii_erasure.go's
-- Erase() ran for this employee, whether triggered by an ad-hoc DPDP/GDPR
-- `DELETE /employees/:id/pii` request or by the scheduled statutory retention purge
-- (hack/retention-purge) — same terminal state either way. NULL means never purged; this is what
-- lets the retention job skip already-purged employees instead of re-erasing already-blanked data.
ALTER TABLE employees ADD COLUMN pii_purged_at TIMESTAMPTZ;
