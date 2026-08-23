// Package authpw hashes and verifies login passwords. Deliberately separate from utility/crypto —
// that package is envelope encryption (reversible, KMS-backed) for PII the app must later read
// back in plaintext; a password must never be reversible at all, so it gets its own algorithm
// (bcrypt, salted+hashed one-way) instead of reusing the PII path.
package authpw

import "golang.org/x/crypto/bcrypt"

// cost 12 is bcrypt's own recommended floor for anything login-facing in 2024+ hardware terms —
// higher than the library default (10) since this only runs once per login attempt, not per
// request.
const cost = 12

func Hash(plain string) (string, error) {
	hash, err := bcrypt.GenerateFromPassword([]byte(plain), cost)
	if err != nil {
		return "", err
	}
	return string(hash), nil
}

// Verify reports whether plain matches hash. A "" hash (no password ever set for this account)
// always fails closed rather than bcrypt.CompareHashAndPassword erroring in some caller-visible way.
func Verify(hash, plain string) bool {
	if hash == "" {
		return false
	}
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(plain)) == nil
}
