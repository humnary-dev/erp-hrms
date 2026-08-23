package dbkit

import (
	"context"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"

	"github.com/factoryhrms/hrms-backend/utility/crypto"
)

// envelope is the process-wide field-encryption helper, wired at boot via Init. It's a package
// var (not passed explicitly through every call) so that Model(ctx, "employees") reads exactly
// like a plain g.DB().Model("employees") call — the whole point of building the hook this way is
// that logic-layer code never has to think about encryption (Phase 2 todo, PII encryption item).
var envelope *crypto.Envelope

// Init wires the envelope-encryption helper used by every dbkit.Model call's crypto hook. Must be
// called once at boot, after the KMS data key provider is constructed, before the HTTP server
// starts accepting requests.
func Init(e *crypto.Envelope) {
	envelope = e
}

// Model returns a *gdb.Model for table bound to ctx (so it participates in whatever transaction
// dbkit.Transaction already opened on ctx, per GoFrame's context-propagated-transaction behavior)
// and with the PII encrypt/decrypt hook attached. Every read/write against a table that has any
// column in consts.EncryptedFields must go through this rather than g.DB().Model directly — the
// hook itself is a no-op for tables/columns it doesn't recognize, so it's always safe to use even
// for tables with no encrypted columns.
func Model(ctx context.Context, table string) *gdb.Model {
	return g.DB().Model(table).Ctx(ctx).Hook(piiHookHandler)
}
