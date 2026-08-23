// Package reqctx defines the small set of per-request values every cross-cutting concern in Phase 2
// needs to read: which tenant, which actor, and what to stamp on the audit trail. Middleware
// (internal/middleware) writes these; internal/dbkit, internal/audit, and the domain services in
// internal/logic/workforce read them. Centralizing the context keys here means every package agrees
// on the same key type/values instead of each re-declaring its own private context key.
package reqctx

import "context"

type ctxKey string

const (
	keyTenantID   ctxKey = "reqctx.tenant_id"
	keyUserID     ctxKey = "reqctx.user_id"
	keyRole       ctxKey = "reqctx.role"
	keyEmployeeID ctxKey = "reqctx.employee_id" // set only for EMPLOYEE/SUPERVISOR-role users linked to a person record
	keyPlantID    ctxKey = "reqctx.plant_id"    // set only for PLANT_MANAGER-role users, resolved from their linked employee row
	keyIPAddress  ctxKey = "reqctx.ip_address"
	keyUserAgent  ctxKey = "reqctx.user_agent"
)

func WithTenantID(ctx context.Context, tenantID string) context.Context {
	return context.WithValue(ctx, keyTenantID, tenantID)
}

// TenantID returns the resolved tenant UUID for this request, or "" if tenant resolution hasn't
// run (or failed open in a code path that shouldn't exist — every workforce-domain DB access must
// go through internal/dbkit, which treats an empty tenant as a hard error rather than silently
// scoping to nothing).
func TenantID(ctx context.Context) string {
	v, _ := ctx.Value(keyTenantID).(string)
	return v
}

func WithUserID(ctx context.Context, userID string) context.Context {
	return context.WithValue(ctx, keyUserID, userID)
}

func UserID(ctx context.Context) string {
	v, _ := ctx.Value(keyUserID).(string)
	return v
}

func WithRole(ctx context.Context, role string) context.Context {
	return context.WithValue(ctx, keyRole, role)
}

func Role(ctx context.Context) string {
	v, _ := ctx.Value(keyRole).(string)
	return v
}

func WithEmployeeID(ctx context.Context, employeeID string) context.Context {
	return context.WithValue(ctx, keyEmployeeID, employeeID)
}

// EmployeeID returns the employees.id linked to the current user (users.employee_id), or "" if
// this login isn't linked to a person record (e.g. HR_ADMIN/SYSTEM_ADMIN accounts often aren't).
// Scoped-read enforcement for EMPLOYEE/SUPERVISOR roles depends on this being set.
func EmployeeID(ctx context.Context) string {
	v, _ := ctx.Value(keyEmployeeID).(string)
	return v
}

func WithPlantID(ctx context.Context, plantID string) context.Context {
	return context.WithValue(ctx, keyPlantID, plantID)
}

func PlantID(ctx context.Context) string {
	v, _ := ctx.Value(keyPlantID).(string)
	return v
}

func WithIPAddress(ctx context.Context, ip string) context.Context {
	return context.WithValue(ctx, keyIPAddress, ip)
}

func IPAddress(ctx context.Context) string {
	v, _ := ctx.Value(keyIPAddress).(string)
	return v
}

func WithUserAgent(ctx context.Context, ua string) context.Context {
	return context.WithValue(ctx, keyUserAgent, ua)
}

func UserAgent(ctx context.Context) string {
	v, _ := ctx.Value(keyUserAgent).(string)
	return v
}
