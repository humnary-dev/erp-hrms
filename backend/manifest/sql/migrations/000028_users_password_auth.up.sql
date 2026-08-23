-- Real password-based login (internal/logic/auth). Nullable — a users row can exist with no
-- password set (e.g. an account only ever meant to be minted a token via hack/dev-token for
-- testing), in which case login for that email correctly fails closed rather than matching an
-- empty hash.
ALTER TABLE users ADD COLUMN password_hash TEXT;
