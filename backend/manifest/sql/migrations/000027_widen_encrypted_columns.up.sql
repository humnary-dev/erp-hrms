-- §8 PII encryption: national_id/mobile_primary/mobile_secondary/emergency_contact_mobile/
-- address_line1/address_line2 (employees) and telephone (tbl_employee_family) are all encrypted at
-- rest by dbkit's field hook (utility/crypto.Envelope.EncryptField — nonce + ciphertext + GCM tag,
-- base64-encoded: roughly 1.4x the plaintext length plus a fixed ~40-byte overhead). Their
-- VARCHAR(N) widths were sized for plaintext despite each column's own comment already saying
-- "encrypted at rest" — photo_url and employee_bank_accounts.account_no got this right from the
-- start (TEXT), these didn't. Never caught before Phase 7's integration tests were the first thing
-- to exercise employee Create against a real Postgres with real KMS-backed encryption instead of a
-- mock.
ALTER TABLE employees ALTER COLUMN national_id TYPE TEXT;
ALTER TABLE employees ALTER COLUMN mobile_primary TYPE TEXT;
ALTER TABLE employees ALTER COLUMN mobile_secondary TYPE TEXT;
ALTER TABLE employees ALTER COLUMN emergency_contact_mobile TYPE TEXT;
ALTER TABLE employees ALTER COLUMN address_line1 TYPE TEXT;
ALTER TABLE employees ALTER COLUMN address_line2 TYPE TEXT;
ALTER TABLE tbl_employee_family ALTER COLUMN telephone TYPE TEXT;
