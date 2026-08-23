package middleware

import (
	"context"
	"fmt"
	"time"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
)

// Claims is this module's JWT payload shape: which tenant, which user, what role, and — when the
// login is linked to a person record (EMPLOYEE/SUPERVISOR, sometimes PLANT_MANAGER) — which
// employee. TenantResolve and Auth both read this; RBAC and scoped-read enforcement downstream key
// entirely off Role/EmployeeID/TenantID, never off anything re-derived per handler.
//
// TokenType distinguishes an access token ("access") from a refresh token ("refresh") signed with
// the same secret — Auth (auth.go) rejects a refresh token presented as a bearer token, since a
// refresh token's only valid use is POST /auth/refresh. RegisteredClaims.ID (jti) is only set on
// refresh tokens, where it's the key internal/authtoken stores/revokes by; access tokens are
// short-lived enough (15m default) that per-token revocation isn't worth the Redis round trip on
// every authenticated request.
type Claims struct {
	UserID     string `json:"uid"`
	TenantID   string `json:"tenant_id"`
	Role       string `json:"role"`
	EmployeeID string `json:"employee_id,omitempty"`
	TokenType  string `json:"typ"`
	jwt.RegisteredClaims
}

func jwtSecret(ctx context.Context) []byte {
	return []byte(g.Cfg().MustGet(ctx, "jwt.secret").String())
}

func jwtIssuer(ctx context.Context) string {
	return g.Cfg().MustGet(ctx, "jwt.issuer").String()
}

// ParseToken verifies signature, expiry, and issuer, returning the decoded Claims on success.
func ParseToken(ctx context.Context, tokenString string) (*Claims, error) {
	claims := &Claims{}
	token, err := jwt.ParseWithClaims(tokenString, claims, func(t *jwt.Token) (any, error) {
		if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", t.Method)
		}
		return jwtSecret(ctx), nil
	}, jwt.WithIssuer(jwtIssuer(ctx)), jwt.WithExpirationRequired())
	if err != nil {
		return nil, fmt.Errorf("parse token: %w", err)
	}
	if !token.Valid {
		return nil, fmt.Errorf("invalid token")
	}
	return claims, nil
}

// GenerateAccessToken signs a new access token for the given identity, TTL from config
// (jwt.accessTokenTTL). Exported for use by whatever issues tokens (internal/logic/auth's real
// login endpoint, and hack/dev-token for tests/tooling that need a valid token to exercise
// Auth/RBAC directly).
func GenerateAccessToken(ctx context.Context, userID, tenantID, role, employeeID string) (string, error) {
	ttl := g.Cfg().MustGet(ctx, "jwt.accessTokenTTL", "15m").Duration()
	now := time.Now()
	claims := Claims{
		UserID:     userID,
		TenantID:   tenantID,
		Role:       role,
		EmployeeID: employeeID,
		TokenType:  "access",
		RegisteredClaims: jwt.RegisteredClaims{
			Issuer:    jwtIssuer(ctx),
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(now.Add(ttl)),
			Subject:   userID,
		},
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString(jwtSecret(ctx))
}

// GenerateRefreshToken signs a new refresh token, TTL from config (jwt.refreshTokenTTL, 168h/7d by
// default). Returns both the signed token and its jti (RegisteredClaims.ID) so the caller
// (internal/logic/auth) can register that jti in internal/authtoken for revocation/rotation —
// unlike an access token, a refresh token's validity isn't determined by signature+expiry alone.
func GenerateRefreshToken(ctx context.Context, userID, tenantID, role, employeeID string) (token string, jti string, err error) {
	ttl := g.Cfg().MustGet(ctx, "jwt.refreshTokenTTL", "168h").Duration()
	now := time.Now()
	jti = uuid.NewString()
	claims := Claims{
		UserID:     userID,
		TenantID:   tenantID,
		Role:       role,
		EmployeeID: employeeID,
		TokenType:  "refresh",
		RegisteredClaims: jwt.RegisteredClaims{
			ID:        jti,
			Issuer:    jwtIssuer(ctx),
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(now.Add(ttl)),
			Subject:   userID,
		},
	}
	signed, err := jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(jwtSecret(ctx))
	if err != nil {
		return "", "", err
	}
	return signed, jti, nil
}

// AccessTokenTTL exposes the configured access-token lifetime (jwt.accessTokenTTL) so
// internal/logic/auth can report it as LoginRes/RefreshRes's expires_in without duplicating the
// config key/default.
func AccessTokenTTL(ctx context.Context) time.Duration {
	return g.Cfg().MustGet(ctx, "jwt.accessTokenTTL", "15m").Duration()
}

// RefreshTokenTTL exposes the configured refresh-token lifetime so internal/authtoken can set a
// matching Redis TTL on the jti it stores — the token and its revocation record must expire
// together, never the Redis entry first (which would let an unexpired signed token outlive its own
// revocability) or the signed token first (a pointless dangling Redis key).
func RefreshTokenTTL(ctx context.Context) time.Duration {
	return g.Cfg().MustGet(ctx, "jwt.refreshTokenTTL", "168h").Duration()
}
