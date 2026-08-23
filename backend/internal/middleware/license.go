package middleware

import (
	"strings"

	"github.com/gogf/gf/v2/net/ghttp"

	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

// LicenseEnforce checks local license_state. If hosting_mode is SELF_HOSTED and license_status is
// DEGRADED, EXPIRED, or SUSPENDED, write HTTP verbs (POST, PUT, PATCH, DELETE) are rejected with a 403.
// GET requests remain active for read-only access.
func LicenseEnforce(r *ghttp.Request) {
	ctx := r.Context()
	method := strings.ToUpper(r.Method)

	// GET, OPTIONS, HEAD read routes are always allowed
	if method == "GET" || method == "OPTIONS" || method == "HEAD" {
		r.Middleware.Next()
		return
	}

	tenantID := reqctx.TenantID(ctx)
	if tenantID == "" {
		r.Middleware.Next()
		return
	}

	// Load license_state for this tenant
	row, err := dbkit.Model(ctx, "license_state").Where("tenant_id", tenantID).One()
	if err != nil || row.IsEmpty() {
		// No license_state constraint active or platform-managed default
		r.Middleware.Next()
		return
	}

	hostingMode := strings.ToUpper(row["hosting_mode"].String())
	licenseStatus := strings.ToUpper(row["license_status"].String())

	if hostingMode == "SELF_HOSTED" && (licenseStatus == "DEGRADED" || licenseStatus == "EXPIRED" || licenseStatus == "SUSPENDED") {
		r.SetError(apierr.Forbidden("License check-in grace period expired: write operations (POST/PUT/PATCH/DELETE) disabled in read-only mode"))
		return
	}

	r.Middleware.Next()
}
