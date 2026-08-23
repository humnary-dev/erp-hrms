package integrationtest

import (
	"context"
	"testing"
	"time"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/testutil"
)

// TestE2E_CreatePositionChangeTermination is §9's "E2E: create employee -> position change ->
// termination".
func TestE2E_CreatePositionChangeTermination(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)

	createEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken,
		newEmployeePayload(tenant, "E2E0001", "E2EID001", "+85512400001"))
	if createEnv.Code != 0 {
		t.Fatalf("create employee: code=%d message=%s", createEnv.Code, createEnv.Message)
	}
	var created struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, createEnv, &created)

	posEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees/"+created.ID+"/positions", hrAdminToken, map[string]any{
		"valid_from":         recentJoinDate(),
		"plant_id":           tenant.PlantID,
		"department_id":      tenant.DepartmentID,
		"basic_wage_monthly": 250.0,
		"change_reason":      "PROMOTION",
	})
	if posEnv.Code != 0 {
		t.Fatalf("position change: code=%d message=%s", posEnv.Code, posEnv.Message)
	}

	histEnv := testutil.Request(t, "GET", "/api/v1/workforce/employees/"+created.ID+"/positions", hrAdminToken, nil)
	if histEnv.Code != 0 {
		t.Fatalf("position history: code=%d message=%s", histEnv.Code, histEnv.Message)
	}
	var history struct {
		Data []struct {
			ChangeReason string `json:"change_reason"`
		} `json:"data"`
	}
	testutil.DecodeData(t, histEnv, &history)
	if len(history.Data) < 2 {
		t.Fatalf("expected at least 2 position_history rows (initial hire + promotion), got %d", len(history.Data))
	}

	termEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees/"+created.ID+"/terminate", hrAdminToken, map[string]any{
		"termination_date":   time.Now().Format("2006-01-02"),
		"termination_type":   "RESIGNED",
		"termination_reason": "E2E flow test termination reason text",
	})
	if termEnv.Code != 0 {
		t.Fatalf("terminate: code=%d message=%s", termEnv.Code, termEnv.Message)
	}

	getEnv := testutil.Request(t, "GET", "/api/v1/workforce/employees/"+created.ID, hrAdminToken, nil)
	var detail struct {
		EmployeeStatus string `json:"employee_status"`
	}
	testutil.DecodeData(t, getEnv, &detail)
	if detail.EmployeeStatus != "TERMINATED" {
		t.Fatalf("expected employee_status=TERMINATED, got %q", detail.EmployeeStatus)
	}
}

// TestE2E_DisciplinaryCreateScanAcknowledgeClose is §9's "E2E: disciplinary record creation -> scan
// upload -> acknowledgement -> closure", including §5.7's close-requires-scan rule actually gating
// the closure (WRITTEN_WARNING-or-higher can't close without a linked DISCIPLINARY_SCAN document).
func TestE2E_DisciplinaryCreateScanAcknowledgeClose(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)

	empEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken,
		newEmployeePayload(tenant, "E2E0002", "E2EID002", "+85512400002"))
	if empEnv.Code != 0 {
		t.Fatalf("create employee: code=%d message=%s", empEnv.Code, empEnv.Message)
	}
	var emp struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, empEnv, &emp)

	createEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees/"+emp.ID+"/disciplinary-records", hrAdminToken, map[string]any{
		"department_id":     tenant.DepartmentID,
		"record_type":       "WRITTEN_WARNING",
		"severity":          "MEDIUM",
		"incident_date":     recentJoinDate(),
		"violation_summary": "Repeated tardiness",
		"description":       "E2E test disciplinary record",
	})
	if createEnv.Code != 0 {
		t.Fatalf("create disciplinary record: code=%d message=%s", createEnv.Code, createEnv.Message)
	}
	var record struct {
		ID          string `json:"id"`
		ReferenceNo string `json:"reference_no"`
	}
	testutil.DecodeData(t, createEnv, &record)
	if record.ReferenceNo == "" {
		t.Fatal("expected a server-generated reference_no")
	}

	t.Run("closing before a scan is linked is rejected", func(t *testing.T) {
		env := testutil.Request(t, "PATCH", "/api/v1/workforce/employees/"+emp.ID+"/disciplinary-records/"+record.ID, hrAdminToken, map[string]any{
			"status":           "CLOSED",
			"resolution_notes": "attempted early close",
		})
		if env.Code == 0 {
			t.Fatal("expected closure to be rejected before any scan is linked")
		}
	})

	scanEnv := testutil.RequestMultipart(t, "/api/v1/workforce/employees/"+emp.ID+"/disciplinary-records/"+record.ID+"/scan", hrAdminToken,
		nil, "file", "warning-scan.pdf", []byte("%PDF-1.4 fake scanned warning letter"))
	if scanEnv.Code != 0 {
		t.Fatalf("upload disciplinary scan: code=%d message=%s", scanEnv.Code, scanEnv.Message)
	}

	ackEnv := testutil.Request(t, "PATCH", "/api/v1/workforce/employees/"+emp.ID+"/disciplinary-records/"+record.ID, hrAdminToken, map[string]any{
		"acknowledged_by_employee": true,
	})
	if ackEnv.Code != 0 {
		t.Fatalf("acknowledge: code=%d message=%s", ackEnv.Code, ackEnv.Message)
	}

	closeEnv := testutil.Request(t, "PATCH", "/api/v1/workforce/employees/"+emp.ID+"/disciplinary-records/"+record.ID, hrAdminToken, map[string]any{
		"status":           "CLOSED",
		"resolution_notes": "Coaching completed, scan on file",
	})
	if closeEnv.Code != 0 {
		t.Fatalf("close after scan linked: code=%d message=%s", closeEnv.Code, closeEnv.Message)
	}

	getEnv := testutil.Request(t, "GET", "/api/v1/workforce/employees/"+emp.ID+"/disciplinary-records/"+record.ID, hrAdminToken, nil)
	if getEnv.Code != 0 {
		t.Fatalf("get disciplinary detail: code=%d message=%s", getEnv.Code, getEnv.Message)
	}
	var detail struct {
		Status                 string `json:"status"`
		AcknowledgedByEmployee bool   `json:"acknowledged_by_employee"`
		Scans                  []any  `json:"scans"`
	}
	testutil.DecodeData(t, getEnv, &detail)
	if detail.Status != "CLOSED" {
		t.Errorf("expected status=CLOSED, got %q", detail.Status)
	}
	if !detail.AcknowledgedByEmployee {
		t.Error("expected acknowledged_by_employee=true")
	}
	if len(detail.Scans) != 1 {
		t.Errorf("expected exactly 1 linked scan, got %d", len(detail.Scans))
	}
}

// seedProductionLine inserts a production_line for the tenant's existing plant/department — not
// part of testutil.Tenant's baseline fixture since only the line-transfer E2E flow needs one.
func seedProductionLine(t *testing.T, ctx context.Context, tenant *testutil.Tenant, code, name string) string {
	t.Helper()
	lineID := uuid.NewString()
	err := dbkit.TransactionAsRole(ctx, tenant.ID, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "production_lines").Data(g.Map{
			"id": lineID, "tenant_id": tenant.ID, "plant_id": tenant.PlantID, "department_id": tenant.DepartmentID,
			"code": code, "name": name, "is_active": true,
		}).Insert()
		return err
	})
	if err != nil {
		t.Fatalf("seed production line: %v", err)
	}
	return lineID
}

// TestE2E_LineTransferCodeRegeneration is §9's "E2E: line transfer under
// PREFIX_LINE_SCOPED_NUMBER, verifying employee_code_history correctness" — §5.1's transactional
// regeneration (empcode_regen.go) exercised through the real Create + PositionChange endpoints.
func TestE2E_LineTransferCodeRegeneration(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)
	_, sysAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleSystemAdmin)

	lineA := seedProductionLine(t, ctx, tenant, "LNA", "Line A")
	lineB := seedProductionLine(t, ctx, tenant, "LNB", "Line B")

	cfgEnv := testutil.Request(t, "PUT", "/api/v1/workforce/settings/employee-code-config", sysAdminToken, map[string]any{
		"scheme":                        "PREFIX_LINE_SCOPED_NUMBER",
		"number_digit_length":           4,
		"separator":                     "-",
		"transfer_line_change_emp_code": true,
	})
	if cfgEnv.Code != 0 {
		t.Fatalf("set employee code config: code=%d message=%s", cfgEnv.Code, cfgEnv.Message)
	}

	payload := newEmployeePayload(tenant, "E2E0003", "E2EID003", "+85512400003")
	payload["line_id"] = lineA
	createEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken, payload)
	if createEnv.Code != 0 {
		t.Fatalf("create employee on line A: code=%d message=%s", createEnv.Code, createEnv.Message)
	}
	var created struct {
		ID      string `json:"id"`
		EmpCode string `json:"emp_code"`
	}
	testutil.DecodeData(t, createEnv, &created)
	if got := created.EmpCode[:len("LNA-")]; got != "LNA-" {
		t.Fatalf("expected initial emp_code prefixed LNA-, got %q", created.EmpCode)
	}

	transferEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees/"+created.ID+"/positions", hrAdminToken, map[string]any{
		"valid_from":    recentJoinDate(),
		"plant_id":      tenant.PlantID,
		"department_id": tenant.DepartmentID,
		"line_id":       lineB,
		"change_reason": "LINE_TRANSFER",
	})
	if transferEnv.Code != 0 {
		t.Fatalf("line transfer position change: code=%d message=%s", transferEnv.Code, transferEnv.Message)
	}

	getEnv := testutil.Request(t, "GET", "/api/v1/workforce/employees/"+created.ID, hrAdminToken, nil)
	var afterDetail struct {
		EmpCode string `json:"emp_code"`
	}
	testutil.DecodeData(t, getEnv, &afterDetail)
	if got := afterDetail.EmpCode[:len("LNB-")]; got != "LNB-" {
		t.Fatalf("expected regenerated emp_code prefixed LNB- after transfer, got %q", afterDetail.EmpCode)
	}
	if afterDetail.EmpCode == created.EmpCode {
		t.Fatal("emp_code should have changed on line transfer")
	}

	histEnv := testutil.Request(t, "GET", "/api/v1/workforce/employees/"+created.ID+"/code-history", hrAdminToken, nil)
	if histEnv.Code != 0 {
		t.Fatalf("code history: code=%d message=%s", histEnv.Code, histEnv.Message)
	}
	var hist struct {
		Data []struct {
			EmpCode      string `json:"emp_code"`
			ValidFrom    string `json:"valid_from"`
			ValidTo      string `json:"valid_to"`
			ChangeReason string `json:"change_reason"`
		} `json:"data"`
	}
	testutil.DecodeData(t, histEnv, &hist)
	if len(hist.Data) != 2 {
		t.Fatalf("expected exactly 2 code-history rows (initial + regen), got %d: %+v", len(hist.Data), hist.Data)
	}

	var sawInitial, sawRegen, sawClosed bool
	for _, row := range hist.Data {
		switch row.ChangeReason {
		case "INITIAL_ASSIGN":
			sawInitial = true
			if row.ValidTo == "" {
				t.Error("the superseded INITIAL_ASSIGN row should have a valid_to set")
			} else {
				sawClosed = true
			}
		case "LINE_TRANSFER_REGEN":
			sawRegen = true
			if row.ValidTo != "" {
				t.Error("the current LINE_TRANSFER_REGEN row should have no valid_to")
			}
			if row.EmpCode != afterDetail.EmpCode {
				t.Errorf("history row emp_code %q should match the employee's current emp_code %q", row.EmpCode, afterDetail.EmpCode)
			}
		}
	}
	if !sawInitial || !sawRegen || !sawClosed {
		t.Fatalf("expected both INITIAL_ASSIGN (closed) and LINE_TRANSFER_REGEN (open) history rows, got %+v", hist.Data)
	}
}
