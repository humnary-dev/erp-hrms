// Command fix-plaintext-pii repairs employees.national_id / employees.mobile_primary rows whose
// stored value is raw plaintext instead of envelope ciphertext. manifest/sql/seed/dev_seed.sql
// inserts these columns via a direct SQL INSERT, which bypasses dbkit's piiEncryptOnInsert hook
// entirely (that hook only fires for INSERTs that go through dbkit.Model, i.e. real app code) — so
// every seeded employee's national_id/mobile_primary is stored as plaintext even though
// consts.EncryptedFields says it should be ciphertext. On read, dbkit's decrypt hook tries to
// base64-decode that plaintext, fails ("illegal base64 data"), logs an error, and silently blanks
// the field rather than erroring — so the API (and every UI screen reading it, e.g. the Personal &
// PII tab) shows an empty value even though the DB literally has one.
//
// A stored value that decodes as valid base64 is assumed to already be real ciphertext (that's
// exactly what dbkit's decrypt hook checks first) and is left untouched.
//
// ⚠️ PREREQUISITE — do not skip: this tool encrypts using whatever DEK ITS OWN process resolves via
// KMSDataKeyProvider.DataKey, exactly like every other process (the app server, another `go run`
// invocation). In APP_ENV=dev every process must share the same static KMS_WRAPPED_DEK from
// .env.example (base64 raw 32-byte key) — if your .env still holds an old KMS-wrapped CiphertextBlob
// from before the static-dev-DEK change, copy the new value from .env.example and restart first.
// Staging/prod: KMS_WRAPPED_DEK must unwrap cleanly via real KMS before running this tool.
//
// Run from the repo root: `go run ./hack/fix-plaintext-pii`
package main

import (
	"context"
	"encoding/base64"
	"fmt"
	"log"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gctx"

	_ "github.com/gogf/gf/contrib/drivers/pgsql/v2" // registers the "pgsql" gdb driver

	"github.com/factoryhrms/hrms-backend/internal/boot"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
)

// targetFields are the employees.EncryptedFields columns known to be seeded as plaintext by
// dev_seed.sql today. Other EncryptedFields columns (photo_url, address_line1/2, ...) aren't
// touched by this tool — a photo_url decrypt failure is a different, unrelated failure mode (AEAD
// auth-tag mismatch, not a base64 decode failure), consistent with stale ciphertext from a rotated
// KMS data key rather than never-encrypted plaintext.
var targetFields = []string{"national_id", "mobile_primary"}

func main() {
	ctx := gctx.New()
	boot.InitConfig()
	boot.InitInfra(ctx)

	tenantRows, err := g.DB().Model("tenants").Ctx(ctx).Fields("id").All()
	if err != nil {
		log.Fatalf("list tenants: %v", err)
	}

	totalFixed := 0
	for _, tenantRow := range tenantRows {
		tenantID := tenantRow["id"].String()
		err := dbkit.TransactionAsRole(ctx, tenantID, func(ctx context.Context) error {
			// Raw select (no dbkit hook) so we see exactly what's stored, not a decrypt attempt.
			rows, err := g.DB().Model("employees").Ctx(ctx).Fields(append([]string{"id"}, targetFields...)).All()
			if err != nil {
				return err
			}
			for _, row := range rows {
				patch := g.Map{}
				var fixedFields []string
				for _, field := range targetFields {
					raw := row[field].String()
					if raw == "" {
						continue
					}
					if _, decErr := base64.StdEncoding.DecodeString(raw); decErr != nil {
						// Re-save the same value through dbkit.Model so the encrypt-on-update hook
						// wraps it properly this time — the raw column already holds the correct
						// plaintext, it just never went through encryption on the way in.
						patch[field] = raw
						fixedFields = append(fixedFields, field)
					}
				}
				if len(patch) == 0 {
					continue
				}
				if _, err := dbkit.Model(ctx, "employees").Where("id", row["id"].String()).Data(patch).Update(); err != nil {
					return fmt.Errorf("employee %s: %w", row["id"].String(), err)
				}
				// Field names only — never log the PII values themselves.
				log.Printf("tenant=%s employee=%s re-encrypted_fields=%v", tenantID, row["id"].String(), fixedFields)
				totalFixed++
			}
			return nil
		})
		if err != nil {
			log.Fatalf("tenant %s: %v", tenantID, err)
		}
	}
	log.Printf("fix-plaintext-pii complete: %d employee rows re-encrypted", totalFixed)
}
