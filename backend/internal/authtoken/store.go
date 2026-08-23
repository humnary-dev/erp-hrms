// Package authtoken tracks which refresh-token jti's (internal/middleware.Claims.RegisteredClaims.ID)
// are currently valid, so a refresh token's usability can be revoked before its own signed expiry —
// something a stateless JWT alone can never do. Redis-backed (not in-process) for the same reason
// internal/ratelimit is: the API can run more than one instance, and revocation must be visible to
// all of them immediately, not just the instance that issued the token.
//
// Every refresh is a rotation: Refresh() in internal/logic/auth revokes the presented jti and
// stores a new one in the same call, so a stolen-then-reused refresh token is detectable (the
// legitimate client's next refresh attempt will find its jti already gone) even though this
// package itself doesn't implement reuse-detection alerting — that's a real gap worth closing
// later, not silently fixed here.
package authtoken

import (
	"context"
	"fmt"
	"time"

	"github.com/redis/go-redis/v9"
)

type Store struct {
	rdb *redis.Client
}

func New(addr string) *Store {
	return &Store{rdb: redis.NewClient(&redis.Options{Addr: addr})}
}

func key(jti string) string {
	return "authtoken:refresh:" + jti
}

// Store records jti as valid for userID, expiring from Redis at the same moment the signed token
// itself expires (ttl should be middleware.RefreshTokenTTL(ctx), or whatever's left of it on
// rotation).
func (s *Store) Store(ctx context.Context, jti, userID string, ttl time.Duration) error {
	if err := s.rdb.Set(ctx, key(jti), userID, ttl).Err(); err != nil {
		return fmt.Errorf("authtoken: store %s: %w", jti, err)
	}
	return nil
}

// IsValid reports whether jti is still registered and belongs to userID — false for an unknown,
// expired, or already-revoked/rotated-away jti, or one that (via a forged/tampered token) claims a
// user_id that doesn't match what was actually stored at issuance time.
func (s *Store) IsValid(ctx context.Context, jti, userID string) (bool, error) {
	stored, err := s.rdb.Get(ctx, key(jti)).Result()
	if err == redis.Nil {
		return false, nil
	}
	if err != nil {
		return false, fmt.Errorf("authtoken: get %s: %w", jti, err)
	}
	return stored == userID, nil
}

// Revoke deletes jti — called on rotation (the just-presented refresh token is superseded by a new
// one) and on logout. Deleting a jti that's already gone is not an error.
func (s *Store) Revoke(ctx context.Context, jti string) error {
	if err := s.rdb.Del(ctx, key(jti)).Err(); err != nil {
		return fmt.Errorf("authtoken: revoke %s: %w", jti, err)
	}
	return nil
}

var defaultStore *Store

func Init(s *Store) {
	defaultStore = s
}

func StoreRefresh(ctx context.Context, jti, userID string, ttl time.Duration) error {
	return defaultStore.Store(ctx, jti, userID, ttl)
}

func IsValid(ctx context.Context, jti, userID string) (bool, error) {
	return defaultStore.IsValid(ctx, jti, userID)
}

func Revoke(ctx context.Context, jti string) error {
	return defaultStore.Revoke(ctx, jti)
}
