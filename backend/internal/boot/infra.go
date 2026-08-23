package boot

import (
	"context"
	"time"

	"github.com/gogf/gf/v2/frame/g"

	"github.com/factoryhrms/hrms-backend/internal/audit"
	"github.com/factoryhrms/hrms-backend/internal/authtoken"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/ratelimit"
	"github.com/factoryhrms/hrms-backend/utility/crypto"
	"github.com/factoryhrms/hrms-backend/utility/storage"
	"github.com/factoryhrms/hrms-backend/utility/validate"
)

// InitInfra wires every Phase 2 cross-cutting singleton — envelope encryption (and, through it,
// dbkit's PII hook and the audit interceptor), object storage, and rate limiting — before the HTTP
// server starts accepting requests. Must run after InitConfig. Order matters: dbkit.Model and
// audit.LogFieldChange both dereference their package-level singleton on first call, so any request
// arriving before InitInfra completes would panic on a nil envelope — call this from cmd.Main
// before g.Server().Run(), never lazily.
func InitInfra(ctx context.Context) {
	keys, err := crypto.NewKMSDataKeyProvider(
		ctx,
		g.Cfg().MustGet(ctx, "kms.endpoint").String(),
		g.Cfg().MustGet(ctx, "kms.region", "us-east-1").String(),
		g.Cfg().MustGet(ctx, "kms.keyAlias").String(),
		g.Cfg().MustGet(ctx, "kms.wrappedDataKey").String(),
	)
	if err != nil {
		panic("boot: init KMS data key provider: " + err.Error())
	}
	envelope := crypto.NewEnvelope(keys)

	dbkit.Init(envelope)
	audit.Init(envelope)
	validate.RegisterRules()

	storageClient, err := storage.New(storage.Config{
		Endpoint:        g.Cfg().MustGet(ctx, "objectStorage.endpoint").String(),
		Region:          g.Cfg().MustGet(ctx, "objectStorage.region").String(),
		Bucket:          g.Cfg().MustGet(ctx, "objectStorage.bucket").String(),
		AccessKeyID:     g.Cfg().MustGet(ctx, "objectStorage.accessKeyId").String(),
		SecretAccessKey: g.Cfg().MustGet(ctx, "objectStorage.secretAccessKey").String(),
		UseSSL:          g.Cfg().MustGet(ctx, "objectStorage.useSSL").Bool(),
		PresignExpiry:   time.Duration(g.Cfg().MustGet(ctx, "objectStorage.presignExpirySeconds").Int()) * time.Second,
	})
	if err != nil {
		panic("boot: init object storage client: " + err.Error())
	}
	storage.Init(storageClient)

	ratelimit.Init(ratelimit.New(g.Cfg().MustGet(ctx, "rateLimit.redisAddr").String()))

	// Same Redis instance ratelimit uses — a second small client, not a shared one, matching
	// ratelimit's own self-contained New(addr) pattern rather than introducing a shared-client
	// abstraction for two callers.
	authtoken.Init(authtoken.New(g.Cfg().MustGet(ctx, "rateLimit.redisAddr").String()))
}
