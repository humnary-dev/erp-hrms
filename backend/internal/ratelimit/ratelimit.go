// Package ratelimit enforces §8's "bulk import capped at 1 job per tenant per 5 minutes". A
// per-tenant cooldown is a token bucket of capacity 1 that refills once every interval — that's
// exactly the semantics implemented here, via a Redis SET-NX-with-TTL: the first caller within a
// window claims the key and gets EX 5m as its own expiry; every caller until that key expires is
// denied. Redis-backed (rather than in-process) because the API can run more than one instance —
// an in-memory counter per instance wouldn't actually cap the tenant to one job across the fleet.
package ratelimit

import (
	"context"
	"fmt"
	"os"
	"strconv"
	"time"

	"github.com/redis/go-redis/v9"
)

type Limiter struct {
	rdb *redis.Client
}

func New(addr string) *Limiter {
	return &Limiter{rdb: redis.NewClient(&redis.Options{Addr: addr})}
}

// Allow claims key for interval if nothing already holds it, returning true if the caller may
// proceed. A denied caller should surface this as "try again later", not retry internally — the
// whole point is bounding concurrent/rapid jobs, not queuing them.
func (l *Limiter) Allow(ctx context.Context, key string, interval time.Duration) (bool, error) {
	ok, err := l.rdb.SetNX(ctx, key, 1, interval).Result()
	if err != nil {
		return false, fmt.Errorf("ratelimit: redis SETNX %s: %w", key, err)
	}
	return ok, nil
}

// bulkImportKey is the key shape every bulk-import rate-limit check uses — centralized so the
// cooldown always keys on the same string a caller building the key by hand might get subtly wrong
// (e.g. forgetting the "bulk-import:" prefix and colliding with an unrelated tenant-keyed lock).
func BulkImportKey(tenantID string) string {
	return "ratelimit:bulk-import:" + tenantID
}

// BulkImportInterval is the §8-mandated cooldown: at most 1 bulk-import job per tenant per 5
// minutes. Shortenable in local dev only, via BULK_IMPORT_INTERVAL_SECONDS (requires APP_ENV=dev
// too, so a stray env var can never weaken this in staging/prod) — manually testing the import flow
// repeatedly otherwise means either waiting out the real 5 minutes or deleting the Redis cooldown
// key by hand every time, which is exactly the friction this exists to remove. Unset by default, so
// dev gets the real 5-minute window too unless a developer explicitly opts into a shorter one.
var BulkImportInterval = func() time.Duration {
	if os.Getenv("APP_ENV") == "dev" {
		if s := os.Getenv("BULK_IMPORT_INTERVAL_SECONDS"); s != "" {
			if secs, err := strconv.Atoi(s); err == nil && secs > 0 {
				return time.Duration(secs) * time.Second
			}
		}
	}
	return 5 * time.Minute
}()

// defaultLimiter backs the package-level convenience functions below, wired once at boot.
var defaultLimiter *Limiter

func Init(l *Limiter) {
	defaultLimiter = l
}

// AllowBulkImport reports whether tenantID may start a new bulk-import job right now.
func AllowBulkImport(ctx context.Context, tenantID string) (bool, error) {
	return defaultLimiter.Allow(ctx, BulkImportKey(tenantID), BulkImportInterval)
}
