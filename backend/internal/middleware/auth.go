// Package middleware holds every cross-cutting request handler shared by workforce controllers:
// tenant resolution (tenant.go), authentication + RBAC (this file), and the log-redaction handler
// (pii_redact.go). It doesn't issue tokens itself — GenerateAccessToken/GenerateRefreshToken
// (jwt.go) are exported so internal/logic/auth's real POST /auth/login|/refresh (added once a
// password_hash column existed to check against) and hack/dev-token can both mint one. §4's own
// contract still lists no /auth/* route — this exists as a pragmatic local addition, not a §4
// endpoint, since MOD-01's actual platform/auth service (multi-module SSO, MFA, etc.) is still
// unbuilt elsewhere; treat this as the dev/single-module stopgap it is, not the final design.
package middleware

import (
	"strings"

	"github.com/gogf/gf/v2/net/ghttp"

	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

// Auth requires a valid `Authorization: Bearer <token>`, decodes it, and stamps the identity
// (user, role, employee) onto the request context for RBAC and every downstream scoped-read
// decorator to read. Must run after TenantResolve in the middleware chain (RouterGroup order:
// TenantResolve, Auth, RBAC(...) per route — see cmd/cmd.go for where §4's route groups attach
// these once Phase 4 registers them). On failure it calls r.SetError and returns without calling
// r.Middleware.Next() — the group's ghttp.MiddlewareHandlerResponse (registered first, so it wraps
// everything after it) renders that error into the standard {code,message,data} envelope once the
// chain unwinds; see internal/apierr's doc comment.
func Auth(r *ghttp.Request) {
	header := r.GetHeader("Authorization")
	if !strings.HasPrefix(header, "Bearer ") {
		r.SetError(apierr.Unauthenticated("missing or malformed Authorization header"))
		return
	}

	claims, err := ParseToken(r.Context(), strings.TrimPrefix(header, "Bearer "))
	if err != nil {
		r.SetError(apierr.Unauthenticated("invalid or expired token"))
		return
	}
	if claims.TokenType == "refresh" {
		r.SetError(apierr.Unauthenticated("refresh tokens cannot be used as a bearer token — call POST /auth/refresh"))
		return
	}

	ctx := r.Context()
	ctx = reqctx.WithUserID(ctx, claims.UserID)
	ctx = reqctx.WithRole(ctx, claims.Role)
	ctx = reqctx.WithTenantID(ctx, claims.TenantID) // authoritative now that the token is verified
	if claims.EmployeeID != "" {
		ctx = reqctx.WithEmployeeID(ctx, claims.EmployeeID)
	}
	ctx = reqctx.WithIPAddress(ctx, r.GetClientIp())
	ctx = reqctx.WithUserAgent(ctx, r.GetHeader("User-Agent"))
	r.SetCtx(ctx)

	if claims.Role == consts.RolePlantManager {
		if plantID, err := resolvePlantManagerScope(r.Context(), claims.EmployeeID); err == nil && plantID != "" {
			r.SetCtx(reqctx.WithPlantID(r.Context(), plantID))
		}
	}

	r.Middleware.Next()
}

// RBAC returns middleware that enforces the declarative allow-list in consts.RoutePermissions for
// whichever route it's attached to. Default-deny: a route pattern with no entry in the table is
// unreachable (§8 "no accidental open endpoint") rather than silently open.
//
// Since it reads r.Router.Method/r.Router.Uri off whichever request actually came in and looks
// that exact pair up in the table, one instance attached group-wide (see internal/cmd/cmd.go)
// correctly enforces every route's own allow-list — no separate RBAC() call is needed per route.
// r.Router.Uri is the registered pattern (e.g. "/employees/:id"), not the resolved path with real
// IDs substituted in, which is why consts.RoutePermissions is authored path-for-path against §4.2.
func RBAC() ghttp.HandlerFunc {
	return func(r *ghttp.Request) {
		role := reqctx.Role(r.Context())
		if role == "" {
			r.SetError(apierr.Unauthenticated("no authenticated identity on request"))
			return
		}

		key := r.Router.Method + ":" + r.Router.Uri
		allowed, ok := consts.RoutePermissions[key]
		if !ok {
			r.SetError(apierr.Forbidden("route has no configured access policy"))
			return
		}
		for _, allowedRole := range allowed {
			if allowedRole == role {
				r.Middleware.Next()
				return
			}
		}
		r.SetError(apierr.Forbidden("role " + role + " is not permitted to call this route"))
	}
}
