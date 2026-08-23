// Package integrationtest drives the real HTTP server (internal/cmd.BuildServer, via
// internal/testutil.StartServer) against a real Postgres/KMS/S3/Redis stack
// (internal/testutil.Setup) — §9's "Integration: every endpoint in §4.2 against a real Postgres
// (testcontainers-go), including RBAC denial cases per role" and "RLS policies actually block
// cross-tenant reads".
package integrationtest

import (
	"fmt"
	"testing"
	"time"

	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/testutil"
)

// recentJoinDate stays within effectivedating.go's 90-day backdate gate (MaxBackdateDays,
// SYSTEM_ADMIN-only beyond that) regardless of what "today" is when the suite runs.
func recentJoinDate() string {
	return time.Now().Add(-24 * time.Hour).Format("2006-01-02")
}

func newEmployeePayload(t *testutil.Tenant, badgeNo, nationalID, mobile string) map[string]any {
	return map[string]any{
		"badge_no":               badgeNo,
		"full_name":              "Test Employee " + badgeNo,
		"date_of_birth":          "1995-01-01",
		"national_id":            nationalID,
		"mobile_primary":         mobile,
		"employment_contract_id": t.EmploymentContractID,
		"basic_wage_monthly":     200.0,
		"join_date":              recentJoinDate(),
		"plant_id":               t.PlantID,
		"department_id":          t.DepartmentID,
	}
}

// TestEmployeeCRUDHappyPath exercises Create -> Get -> Patch -> Terminate -> Reinstate as HR_ADMIN
// against the real HTTP stack end to end.
func TestEmployeeCRUDHappyPath(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)

	createEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken,
		newEmployeePayload(tenant, "B0001", "NIDCRUD1", "+85512340001"))
	if createEnv.Code != 0 {
		t.Fatalf("create employee: code=%d message=%s", createEnv.Code, createEnv.Message)
	}
	var created struct {
		ID      string `json:"id"`
		EmpCode string `json:"emp_code"`
	}
	testutil.DecodeData(t, createEnv, &created)
	if created.ID == "" || created.EmpCode == "" {
		t.Fatalf("expected id and emp_code in create response, got %+v", created)
	}

	getEnv := testutil.Request(t, "GET", "/api/v1/workforce/employees/"+created.ID, hrAdminToken, nil)
	if getEnv.Code != 0 {
		t.Fatalf("get employee: code=%d message=%s", getEnv.Code, getEnv.Message)
	}
	var detail struct {
		ID       string `json:"id"`
		FullName string `json:"full_name"`
	}
	testutil.DecodeData(t, getEnv, &detail)
	if detail.FullName != "Test Employee B0001" {
		t.Fatalf("expected full_name to round-trip, got %q", detail.FullName)
	}

	patchEnv := testutil.Request(t, "PATCH", "/api/v1/workforce/employees/"+created.ID, hrAdminToken, map[string]any{
		"full_name":     "Renamed Employee",
		"change_reason": "integration test rename",
	})
	if patchEnv.Code != 0 {
		t.Fatalf("patch employee: code=%d message=%s", patchEnv.Code, patchEnv.Message)
	}

	getEnv2 := testutil.Request(t, "GET", "/api/v1/workforce/employees/"+created.ID, hrAdminToken, nil)
	testutil.DecodeData(t, getEnv2, &detail)
	if detail.FullName != "Renamed Employee" {
		t.Fatalf("expected patched full_name, got %q", detail.FullName)
	}

	termEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees/"+created.ID+"/terminate", hrAdminToken, map[string]any{
		"termination_date":   time.Now().Format("2006-01-02"),
		"termination_type":   "RESIGNED",
		"termination_reason": "integration test termination reason text",
	})
	if termEnv.Code != 0 {
		t.Fatalf("terminate employee: code=%d message=%s", termEnv.Code, termEnv.Message)
	}

	reinstateEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees/"+created.ID+"/reinstate", hrAdminToken, map[string]any{
		"reason": "integration test reinstatement",
	})
	if reinstateEnv.Code != 0 {
		t.Fatalf("reinstate employee: code=%d message=%s", reinstateEnv.Code, reinstateEnv.Message)
	}
}

// TestRBACDenial is §9's "RBAC denial cases per role": a representative sweep of routes where a
// wrong role (or no token at all) must be rejected with the role/route's actual configured verdict
// from consts.RoutePermissions, not just "some error".
func TestRBACDenial(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)
	_, employeeToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleEmployee)

	createEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken,
		newEmployeePayload(tenant, "B0002", "RBAC0002", "+85512340002"))
	if createEnv.Code != 0 {
		t.Fatalf("setup: create employee: code=%d message=%s", createEnv.Code, createEnv.Message)
	}
	var created struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, createEnv, &created)

	cases := []struct {
		name     string
		method   string
		path     string
		token    string
		body     any
		wantCode int
	}{
		{"unauthenticated create is rejected", "POST", "/api/v1/workforce/employees", "", newEmployeePayload(tenant, "B0003", "RBAC0003", "+85512340003"), 401},
		{"EMPLOYEE role cannot create employees", "POST", "/api/v1/workforce/employees", employeeToken, newEmployeePayload(tenant, "B0004", "RBAC0004", "+85512340004"), 403},
		{"EMPLOYEE role cannot terminate", "POST", fmt.Sprintf("/api/v1/workforce/employees/%s/terminate", created.ID), employeeToken, map[string]any{
			"termination_date": time.Now().Format("2006-01-02"), "termination_type": "RESIGNED", "termination_reason": "should be denied before reaching logic",
		}, 403},
		{"EMPLOYEE role cannot bulk export", "GET", "/api/v1/workforce/employees/export?reason_code=x", employeeToken, nil, 403},
		{"EMPLOYEE role cannot list global audit log", "GET", "/api/v1/workforce/audit-log", employeeToken, nil, 403},
		{"HR_ADMIN can reach a route EMPLOYEE cannot", "GET", "/api/v1/workforce/employees/" + created.ID, hrAdminToken, nil, 0},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			env := testutil.Request(t, tc.method, tc.path, tc.token, tc.body)
			if env.Code != tc.wantCode {
				t.Errorf("%s %s: want code %d, got %d (message=%s)", tc.method, tc.path, tc.wantCode, env.Code, env.Message)
			}
		})
	}
}
