package middleware

import (
	"strings"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/net/ghttp"

	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

// TenantResolve is the very first middleware in the chain for every tenant-scoped route: it
// decides which tenant this request belongs to and stamps it onto the request context so
// dbkit.Transaction can `SET LOCAL app.current_tenant` before any query runs — no downstream code
// (controller, service, logic) ever computes a tenant_id itself.
//
// Resolution order: (1) the `tenant_id` claim of a valid Authorization: Bearer JWT, since that's
// what every authenticated request already carries; (2) failing that (no token yet — e.g. a
// pre-auth endpoint), the subdomain of the Host header, looked up against tenants.slug. A request
// that resolves neither is simply left with no tenant in context — it isn't rejected here, because
// this middleware doesn't know which routes require a tenant (e.g. /healthz doesn't); Auth and
// dbkit.Transaction are what actually enforce that a tenant is present where one is required.
func TenantResolve(r *ghttp.Request) {
	ctx := r.Context()

	if tenantID := tenantFromBearerToken(r); tenantID != "" {
		r.SetCtx(reqctx.WithTenantID(ctx, tenantID))
		r.Middleware.Next()
		return
	}

	if tenantID := tenantFromSubdomain(r); tenantID != "" {
		r.SetCtx(reqctx.WithTenantID(r.Context(), tenantID))
	}
	r.Middleware.Next()
}

func tenantFromBearerToken(r *ghttp.Request) string {
	auth := r.GetHeader("Authorization")
	if !strings.HasPrefix(auth, "Bearer ") {
		return ""
	}
	claims, err := ParseToken(r.Context(), strings.TrimPrefix(auth, "Bearer "))
	if err != nil {
		return ""
	}
	return claims.TenantID
}

// tenantFromSubdomain resolves e.g. "acme.hrms.example.com" -> tenants.slug = "acme". Per
// docs/MULTI_TENANCY.md, `tenants` itself is deliberately excluded from RLS (it IS the tenant, not
// scoped to one), so this plain lookup needs no transaction/session var.
func tenantFromSubdomain(r *ghttp.Request) string {
	host := r.GetHost()
	host, _, _ = strings.Cut(host, ":") // strip port, if any
	slug, _, ok := strings.Cut(host, ".")
	if !ok || slug == "" {
		return ""
	}

	value, err := g.DB().Model("tenants").Ctx(r.Context()).
		Where("slug", slug).
		Where("is_active", true).
		Value("id")
	if err != nil || value.IsEmpty() {
		return ""
	}
	return value.String()
}
