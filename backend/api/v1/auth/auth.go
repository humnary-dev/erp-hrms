// Package auth holds request/response DTOs for the login/refresh/logout endpoints
// internal/logic/auth implements. Not part of MOD-01's own §4 WORKFORCE API CONTRACT surface (§4
// lists no /auth/* route at all — see internal/middleware/auth.go's package doc comment) — this is
// a pragmatic local addition so the app has a real credential-based session instead of only
// hack/dev-token-minted identities, pending whatever multi-module platform/auth service eventually
// supersedes it.
package auth

import "github.com/gogf/gf/v2/frame/g"

type ResolveOrgsReq struct {
	g.Meta `path:"/orgs" method:"post" tags:"Auth" summary:"Look up which tenant(s) an email has an account in — the pre-auth step behind the login form's org auto-detect, before password entry"`
	Email  string `json:"email" v:"required|email"`
}

type ResolveOrgsRes struct {
	// Empty when the email has no account anywhere (or only inactive ones) — deliberately
	// indistinguishable from an unrecognized email at this layer; Login's own generic "invalid
	// tenant, email, or password" is still what actually rejects the attempt.
	Orgs []OrgSummary `json:"orgs"`
}

type OrgSummary struct {
	Slug string `json:"slug"`
	Name string `json:"name"`
}

type LoginReq struct {
	g.Meta `path:"/login" method:"post" tags:"Auth" summary:"Password login — issues an access+refresh token pair"`
	// Required when the request doesn't already carry a resolvable tenant (TenantResolve's
	// subdomain fallback) — e.g. every local-dev request against a bare "localhost" origin. Look
	// up by tenants.slug, same lookup TenantResolve's subdomain path uses.
	TenantSlug string `json:"tenant_slug"`
	Email      string `json:"email" v:"required|email"`
	Password   string `json:"password" v:"required"`
}

type LoginRes struct {
	AccessToken  string       `json:"access_token"`
	RefreshToken string       `json:"refresh_token"`
	ExpiresIn    int          `json:"expires_in"` // seconds, access token TTL
	User         LoginResUser `json:"user"`
}

type LoginResUser struct {
	ID                string `json:"id"`
	Email             string `json:"email"`
	FullName          string `json:"full_name"`
	Role              string `json:"role"`
	TenantID          string `json:"tenant_id"`
	EmployeeID        string `json:"employee_id,omitempty"`
	PreferredLanguage  string `json:"preferred_language,omitempty"`
}

type RefreshReq struct {
	g.Meta       `path:"/refresh" method:"post" tags:"Auth" summary:"Exchange a still-valid refresh token for a new access+refresh pair (rotation)"`
	RefreshToken string `json:"refresh_token" v:"required"`
}

type RefreshRes struct {
	AccessToken  string `json:"access_token"`
	RefreshToken string `json:"refresh_token"`
	ExpiresIn    int    `json:"expires_in"`
}

type LogoutReq struct {
	g.Meta       `path:"/logout" method:"post" tags:"Auth" summary:"Revoke a refresh token (best-effort — the paired access token remains valid until its own short expiry)"`
	RefreshToken string `json:"refresh_token" v:"required"`
}

type LogoutRes struct{}
