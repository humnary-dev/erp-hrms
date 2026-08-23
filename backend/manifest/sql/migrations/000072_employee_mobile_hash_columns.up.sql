-- Global Search employee-search extension (todos/MOD-01/GlobalSearch_Employee_Extra_Search_Fields_backend_frontend.md).
-- mobile_primary/mobile_secondary are envelope-encrypted (random nonce per write, per
-- utility/crypto/envelope.go), so they can never be matched with a SQL-side ILIKE/equality
-- against the ciphertext. Same fix already used for national_id_hash (000002): a deterministic
-- SHA-256 sibling column, populated from plaintext at insert/update time, giving exact-match
-- lookup without ever storing the plaintext number twice. Not UNIQUE — unlike national_id, two
-- employees sharing a phone number is expected (see duplicate.go's MobileMatch "soft match").
ALTER TABLE employees
  ADD COLUMN IF NOT EXISTS mobile_primary_hash VARCHAR(64),
  ADD COLUMN IF NOT EXISTS mobile_secondary_hash VARCHAR(64);

CREATE INDEX IF NOT EXISTS idx_employees_mobile_primary_hash ON employees(mobile_primary_hash);
CREATE INDEX IF NOT EXISTS idx_employees_mobile_secondary_hash ON employees(mobile_secondary_hash);
