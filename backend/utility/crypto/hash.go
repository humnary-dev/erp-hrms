package crypto

import (
	"crypto/sha256"
	"encoding/hex"
)

// HashForLookup computes the SHA-256 hex digest used for `national_id_hash`-style duplicate
// detection (§5.2). It must always be computed from the plaintext value the caller has in hand
// (e.g. a request DTO field) — never from the encrypted column value, since that has a random
// nonce baked in and hashes differently every time even for the same plaintext.
func HashForLookup(plaintext string) string {
	sum := sha256.Sum256([]byte(plaintext))
	return hex.EncodeToString(sum[:])
}
