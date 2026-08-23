package dbkit

import (
	"context"

	"github.com/gogf/gf/v2/database/gdb"

	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

// ScopeEmployees narrows m — a Model built directly on the employees table (or anything else
// whose primary key column is `id` and whose row IS an employee) — to what the caller's role is
// allowed to see. This is layered on top of RBAC, not a replacement for it: RBAC decides whether a
// role can call the endpoint at all; this decides which rows of the underlying table a call from
// that role actually returns. HR_ADMIN/HR_OFFICER/PAYROLL_MANAGER/SYSTEM_ADMIN see everything a
// tenant has (RLS is still the tenant boundary underneath).
func ScopeEmployees(ctx context.Context, m *gdb.Model) *gdb.Model {
	switch reqctx.Role(ctx) {
	case consts.RoleEmployee:
		return m.Where("id", reqctx.EmployeeID(ctx))
	case consts.RoleSupervisor:
		return m.Where("reports_to_id", reqctx.EmployeeID(ctx))
	case consts.RolePlantManager:
		return m.Where("plant_id", reqctx.PlantID(ctx))
	default:
		return m
	}
}

// ScopeEmployeeOwned narrows m — a Model on a table that references an employee via
// employeeIDColumn (e.g. "employee_id" on employee_documents, employee_bank_accounts,
// employee_disciplinary_records, ...) — the same way ScopeEmployees does, but via a subquery
// against employees since the owning row on m isn't itself an employees row.
func ScopeEmployeeOwned(ctx context.Context, m *gdb.Model, employeeIDColumn string) *gdb.Model {
	switch reqctx.Role(ctx) {
	case consts.RoleEmployee:
		return m.Where(employeeIDColumn, reqctx.EmployeeID(ctx))
	case consts.RoleSupervisor:
		return m.Where(
			employeeIDColumn+" IN (SELECT id FROM employees WHERE reports_to_id = ?)",
			reqctx.EmployeeID(ctx),
		)
	case consts.RolePlantManager:
		return m.Where(
			employeeIDColumn+" IN (SELECT id FROM employees WHERE plant_id = ?)",
			reqctx.PlantID(ctx),
		)
	default:
		return m
	}
}
