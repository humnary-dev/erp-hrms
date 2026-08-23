package consts

// RoleHRAdmin and friends are the seven MOD-01 user roles (§1.3 of the module doc). Kept as a
// closed Go const set — rather than validated only by the `users.role` CHECK/VARCHAR — so RBAC
// middleware (Phase 2) and seed data can reference them without risking a typo silently becoming a
// new, unintended role.
const (
	RoleHRAdmin        = "HR_ADMIN"
	RoleHROfficer      = "HR_OFFICER"
	RolePayrollManager = "PAYROLL_MANAGER"
	RoleSupervisor     = "SUPERVISOR"
	RolePlantManager   = "PLANT_MANAGER"
	RoleEmployee       = "EMPLOYEE"
	RoleSystemAdmin    = "SYSTEM_ADMIN"
)

// AllRoles is the full closed set, used for request validation (gvalid `in:` rules) and seed data.
var AllRoles = []string{
	RoleHRAdmin,
	RoleHROfficer,
	RolePayrollManager,
	RoleSupervisor,
	RolePlantManager,
	RoleEmployee,
	RoleSystemAdmin,
}
