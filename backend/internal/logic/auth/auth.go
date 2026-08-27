// Package auth implements service.IAuth: password login, refresh-token rotation, and logout. See
// api/v1/auth's package doc comment for why this exists outside §4's own contract.
package auth

import (
	"context"
	"time"

	"github.com/gogf/gf/v2/frame/g"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/auth"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/authtoken"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/middleware"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/internal/service"
	"github.com/factoryhrms/hrms-backend/utility/authpw"
)

type sAuth struct{}

func init() {
	service.RegisterAuth(New())
}

func New() *sAuth {
	return &sAuth{}
}

// resolveTenantID prefers an explicit tenant_slug from the request body (the only option for a
// bare-origin request with no subdomain, e.g. every local-dev call) and falls back to whatever
// TenantResolve's subdomain lookup already put on ctx. Plain g.DB() lookup, not dbkit — like
// TenantResolve's own tenantFromSubdomain, `tenants` is deliberately excluded from RLS (it IS the
// tenant, not scoped to one), so no transaction/session var is needed to read it.
func resolveTenantID(ctx context.Context, tenantSlug string) (string, error) {
	if tenantSlug == "" {
		if id := reqctx.TenantID(ctx); id != "" {
			return id, nil
		}
		return "", apierr.Validation("tenant could not be resolved — provide tenant_slug")
	}
	value, err := g.DB().Model("tenants").Ctx(ctx).
		Where("slug", tenantSlug).
		Where("is_active", true).
		Value("id")
	if err != nil {
		return "", err
	}
	if value.IsEmpty() {
		return "", apierr.Unauthenticated("invalid tenant, email, or password")
	}
	return value.String(), nil
}

// ResolveOrgs answers "which tenant(s) does this email have an account in" ahead of password
// entry, so the login form can skip asking the user to know/type their org slug up front — auto-
// filling it when there's exactly one match, prompting a choice when there's more than one.
//
// Queries user_tenant_lookup, not `users` — `users` carries FORCE ROW LEVEL SECURITY scoped to
// app.current_tenant (000020_rls_policies.up.sql) precisely so nothing can see it across tenants,
// and no tenant is known yet at this point in the flow. user_tenant_lookup is a deliberately
// narrow, RLS-exempt mirror maintained by a DB trigger for exactly this lookup (see
// 000029_user_tenant_lookup.up.sql) — like resolveTenantID's direct read of `tenants` below, a
// plain g.DB() query is correct here, not dbkit.Model (no tenant transaction is open, and neither
// table holds encrypted columns dbkit's crypto hook would need to touch).
func (s *sAuth) ResolveOrgs(ctx context.Context, req *v1.ResolveOrgsReq) (res *v1.ResolveOrgsRes, err error) {
	rows, err := g.DB().Model("user_tenant_lookup ul").Ctx(ctx).
		InnerJoin("tenants t", "t.id = ul.tenant_id").
		Where("ul.email", req.Email).
		Where("ul.is_active", true).
		Where("t.is_active", true).
		Fields("t.slug AS slug", "t.company_name AS name").
		OrderAsc("t.company_name").
		All()
	if err != nil {
		return nil, err
	}

	orgs := make([]v1.OrgSummary, 0, len(rows))
	for _, row := range rows {
		orgs = append(orgs, v1.OrgSummary{Slug: row["slug"].String(), Name: row["name"].String()})
	}
	return &v1.ResolveOrgsRes{Orgs: orgs}, nil
}

func (s *sAuth) Login(ctx context.Context, req *v1.LoginReq) (res *v1.LoginRes, err error) {
	tenantID, err := resolveTenantID(ctx, req.TenantSlug)
	if err != nil {
		return nil, err
	}

	err = dbkit.TransactionAsRole(ctx, tenantID, func(ctx context.Context) error {
		row, qErr := dbkit.Model(ctx, "users").
			Where("tenant_id", tenantID).
			Where("email", req.Email).
			Where("is_active", true).
			One()
		if qErr != nil {
			return qErr
		}
		// Deliberately the same error for "no such user" and "wrong password" — a distinct
		// "no such user" response would let an attacker enumerate valid emails per tenant.
		if row.IsEmpty() || !authpw.Verify(row["password_hash"].String(), req.Password) {
			return apierr.Unauthenticated("invalid tenant, email, or password")
		}

		userID := row["id"].String()
		role := row["role"].String()
		employeeID := row["employee_id"].String()

		accessToken, genErr := middleware.GenerateAccessToken(ctx, userID, tenantID, role, employeeID)
		if genErr != nil {
			return genErr
		}
		refreshToken, jti, genErr := middleware.GenerateRefreshToken(ctx, userID, tenantID, role, employeeID)
		if genErr != nil {
			return genErr
		}
		if storeErr := authtoken.StoreRefresh(ctx, jti, userID, middleware.RefreshTokenTTL(ctx)); storeErr != nil {
			return storeErr
		}

		if _, updErr := dbkit.Model(ctx, "users").Where("id", userID).
			Data(g.Map{"last_login_at": time.Now()}).Update(); updErr != nil {
			return updErr
		}

		prefLang := row["preferred_language"].String()
		if prefLang == "" {
			prefLang = "en"
		}

		res = &v1.LoginRes{
			AccessToken:  accessToken,
			RefreshToken: refreshToken,
			ExpiresIn:    int(middleware.AccessTokenTTL(ctx).Seconds()),
			User: v1.LoginResUser{
				ID:                userID,
				Email:             req.Email,
				FullName:          row["full_name"].String(),
				Role:              role,
				TenantID:          tenantID,
				EmployeeID:        employeeID,
				PreferredLanguage: prefLang,
			},
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return res, nil
}

func (s *sAuth) Refresh(ctx context.Context, req *v1.RefreshReq) (res *v1.RefreshRes, err error) {
	claims, err := middleware.ParseToken(ctx, req.RefreshToken)
	if err != nil {
		return nil, apierr.Unauthenticated("invalid or expired refresh token")
	}
	if claims.TokenType != "refresh" {
		return nil, apierr.Unauthenticated("not a refresh token")
	}

	valid, err := authtoken.IsValid(ctx, claims.ID, claims.UserID)
	if err != nil {
		return nil, err
	}
	if !valid {
		return nil, apierr.Unauthenticated("refresh token has been revoked or already used")
	}

	// Re-check is_active on every refresh — a deactivated user's still-signed refresh tokens must
	// stop renewing immediately, not just at their own 7-day expiry.
	active := false
	txErr := dbkit.TransactionAsRole(ctx, claims.TenantID, func(ctx context.Context) error {
		value, qErr := dbkit.Model(ctx, "users").Where("id", claims.UserID).Value("is_active")
		if qErr != nil {
			return qErr
		}
		active = value.Bool()
		return nil
	})
	if txErr != nil {
		return nil, txErr
	}
	if !active {
		_ = authtoken.Revoke(ctx, claims.ID)
		return nil, apierr.Unauthenticated("account is no longer active")
	}

	// Rotation: the presented jti is superseded the instant a new one is issued, so a stolen
	// refresh token and its legitimate owner can't both keep refreshing off the same jti.
	if err := authtoken.Revoke(ctx, claims.ID); err != nil {
		return nil, err
	}

	accessToken, err := middleware.GenerateAccessToken(ctx, claims.UserID, claims.TenantID, claims.Role, claims.EmployeeID)
	if err != nil {
		return nil, err
	}
	refreshToken, jti, err := middleware.GenerateRefreshToken(ctx, claims.UserID, claims.TenantID, claims.Role, claims.EmployeeID)
	if err != nil {
		return nil, err
	}
	if err := authtoken.StoreRefresh(ctx, jti, claims.UserID, middleware.RefreshTokenTTL(ctx)); err != nil {
		return nil, err
	}

	return &v1.RefreshRes{
		AccessToken:  accessToken,
		RefreshToken: refreshToken,
		ExpiresIn:    int(middleware.AccessTokenTTL(ctx).Seconds()),
	}, nil
}

func (s *sAuth) Logout(ctx context.Context, req *v1.LogoutReq) (res *v1.LogoutRes, err error) {
	// Best-effort and always "succeeds" from the caller's perspective — an already-expired or
	// malformed token has nothing to revoke, which isn't a failure condition for a logout call.
	if claims, err := middleware.ParseToken(ctx, req.RefreshToken); err == nil && claims.TokenType == "refresh" {
		_ = authtoken.Revoke(ctx, claims.ID)
	}
	return &v1.LogoutRes{}, nil
}
