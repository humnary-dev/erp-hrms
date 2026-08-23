// Package crypto implements field-level envelope encryption for PII columns (§5.8, §8) and the
// SHA-256 hashing used for duplicate detection (§5.2). "Envelope encryption" here means: a KMS
// holds the Key-Encryption-Key (KEK) and never releases it; this process only ever holds a
// plaintext Data-Encryption-Key (DEK) that KMS unwrapped for it, and that DEK is what actually
// does the AES-256-GCM work on row data. No key material is derived locally — see DataKeyProvider.
package crypto

import "context"

// DataKeyProvider hands back the plaintext 32-byte AES-256 data key this process should use for
// field encryption, unwrapping it from KMS as needed. Implementations must never derive this key
// from a local secret/passphrase — the whole point of the envelope-encryption requirement (§8) is
// that compromising the app's config/env alone (without also compromising KMS) must not be enough
// to decrypt data at rest.
type DataKeyProvider interface {
	// DataKey returns the current plaintext DEK. Implementations should cache the unwrapped key in
	// memory for the process lifetime (KMS calls are too slow/expensive per-field).
	DataKey(ctx context.Context) ([]byte, error)
}
