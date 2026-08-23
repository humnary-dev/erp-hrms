package dbkit

import (
	"context"
	"database/sql"

	"github.com/gogf/gf/v2/container/gvar"
	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/util/gconv"

	"github.com/factoryhrms/hrms-backend/internal/consts"
)

// piiHookHandler is attached to every dbkit.Model call. It transparently encrypts
// consts.EncryptedFields columns on INSERT/UPDATE and decrypts them on SELECT, so callers
// (Phase 3 domain services, Phase 4 controllers once built) read and write plain Go strings and
// never construct ciphertext or call utility/crypto themselves.
var piiHookHandler = gdb.HookHandler{
	Select: piiDecryptOnSelect,
	Insert: piiEncryptOnInsert,
	Update: piiEncryptOnUpdate,
}

func isEncryptedField(name string) bool {
	for _, f := range consts.EncryptedFields {
		if f == name {
			return true
		}
	}
	return false
}

func piiEncryptOnInsert(ctx context.Context, in *gdb.HookInsertInput) (result sql.Result, err error) {
	for _, row := range in.Data {
		for field, val := range row {
			if !isEncryptedField(field) {
				continue
			}
			plain := gconv.String(val)
			if plain == "" {
				continue
			}
			cipher, encErr := envelope.EncryptField(ctx, plain)
			if encErr != nil {
				return nil, encErr
			}
			row[field] = cipher
		}
	}
	return in.Next(ctx)
}

func piiEncryptOnUpdate(ctx context.Context, in *gdb.HookUpdateInput) (result sql.Result, err error) {
	if data, ok := in.Data.(map[string]any); ok {
		for field, val := range data {
			if !isEncryptedField(field) {
				continue
			}
			plain := gconv.String(val)
			if plain == "" {
				continue
			}
			cipher, encErr := envelope.EncryptField(ctx, plain)
			if encErr != nil {
				return nil, encErr
			}
			data[field] = cipher
		}
	}
	return in.Next(ctx)
}

func piiDecryptOnSelect(ctx context.Context, in *gdb.HookSelectInput) (result gdb.Result, err error) {
	result, err = in.Next(ctx)
	if err != nil {
		return nil, err
	}
	for _, record := range result {
		for field, value := range record {
			if !isEncryptedField(field) || value.IsEmpty() {
				continue
			}
			plain, decErr := envelope.DecryptField(ctx, value.String())
			if decErr != nil {
				// A single corrupt/undecryptable field must not fail an entire list query — log
				// and blank it rather than either panicking the request or leaking raw ciphertext
				// to a caller that will render it as if it were plaintext.
				g.Log().Errorf(ctx, "dbkit: decrypt field %q failed: %v", field, decErr)
				record[field] = gdb.Value(nil)
				continue
			}
			record[field] = gvar.New(plain)
		}
	}
	return result, nil
}
