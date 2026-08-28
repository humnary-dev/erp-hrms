package integrationtest

import (
	"context"
	"testing"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/testutil"
)

// TestTransferBoardListReconstructsFromAndToDepartments exercises the real transfer path
// (POST /employees/:id/positions with change_reason=TRANSFER, the same call TransferModal.tsx
// makes) followed by the new Transfer Board list/export/report endpoints, against the real HTTP
// stack + Postgres. This is the key thing to verify end to end: transfer_board.go's self-join
// (position_history p ON p.valid_to = t.valid_from - INTERVAL '1 day') actually reconstructs the
// "from" department/line from the row ApplyPositionChange closed out, not just the "to" side that
// was directly submitted.
func TestTransferBoardListReconstructsFromAndToDepartments(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)

	// testutil.NewTenant only seeds one department — insert a second one to transfer into.
	targetDeptID := uuid.NewString()
	if err := dbkit.TransactionAsRole(ctx, tenant.ID, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "departments").Data(g.Map{
			"id": targetDeptID, "tenant_id": tenant.ID, "plant_id": tenant.PlantID, "code": "D2",
			"name": "Target Department", "authorized_headcount": 100, "is_active": true,
		}).Insert()
		return err
	}); err != nil {
		t.Fatalf("seed target department: %v", err)
	}

	createEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken,
		newEmployeePayload(tenant, "BXFER1", "NIDXFER1", "+85512340201"))
	if createEnv.Code != 0 {
		t.Fatalf("create employee: code=%d message=%s", createEnv.Code, createEnv.Message)
	}
	var created struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, createEnv, &created)

	transferDate := recentJoinDate()
	transferEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees/"+created.ID+"/positions", hrAdminToken, map[string]any{
		"valid_from":                  transferDate,
		"plant_id":                    tenant.PlantID,
		"department_id":               targetDeptID,
		"basic_wage_monthly":          200.0,
		"overtime_basic_wage_monthly": 0.0,
		"change_reason":               "TRANSFER",
	})
	if transferEnv.Code != 0 {
		t.Fatalf("submit transfer: code=%d message=%s", transferEnv.Code, transferEnv.Message)
	}

	listEnv := testutil.Request(t, "GET", "/api/v1/workforce/transfers?search=BXFER1", hrAdminToken, nil)
	if listEnv.Code != 0 {
		t.Fatalf("list transfers: code=%d message=%s", listEnv.Code, listEnv.Message)
	}
	var listBody struct {
		Data []struct {
			EmployeeID     string `json:"employee_id"`
			TransferDate   string `json:"transfer_date"`
			FromDepartment *struct {
				ID   string `json:"id"`
				Name string `json:"name"`
			} `json:"from_department"`
			ToDepartment *struct {
				ID   string `json:"id"`
				Name string `json:"name"`
			} `json:"to_department"`
		} `json:"data"`
	}
	testutil.DecodeData(t, listEnv, &listBody)

	found := false
	for _, row := range listBody.Data {
		if row.EmployeeID != created.ID {
			continue
		}
		found = true
		if row.TransferDate != transferDate {
			t.Fatalf("expected transfer_date %q, got %q", transferDate, row.TransferDate)
		}
		if row.FromDepartment == nil || row.FromDepartment.ID != tenant.DepartmentID {
			t.Fatalf("expected from_department to be the employee's original department %q, got %+v", tenant.DepartmentID, row.FromDepartment)
		}
		if row.ToDepartment == nil || row.ToDepartment.ID != targetDeptID {
			t.Fatalf("expected to_department to be the new target department %q, got %+v", targetDeptID, row.ToDepartment)
		}
	}
	if !found {
		t.Fatalf("transferred employee not found in transfer board list")
	}

	// Target-department filter should also find the row.
	filteredEnv := testutil.Request(t, "GET", "/api/v1/workforce/transfers?target_department_id="+targetDeptID, hrAdminToken, nil)
	if filteredEnv.Code != 0 {
		t.Fatalf("filter transfers by target department: code=%d message=%s", filteredEnv.Code, filteredEnv.Message)
	}
	var filteredBody struct {
		Data []struct {
			EmployeeID string `json:"employee_id"`
		} `json:"data"`
	}
	testutil.DecodeData(t, filteredEnv, &filteredBody)
	filterFound := false
	for _, row := range filteredBody.Data {
		if row.EmployeeID == created.ID {
			filterFound = true
		}
	}
	if !filterFound {
		t.Fatalf("expected target_department_id filter to include the transferred employee")
	}

	exportEnv := testutil.Request(t, "POST", "/api/v1/workforce/transfers/export", hrAdminToken, map[string]any{
		"reason_code": "ROUTINE_AUDIT",
		"format":      "csv",
		"search":      "BXFER1",
	})
	if exportEnv.Code != 0 {
		t.Fatalf("export transfers: code=%d message=%s", exportEnv.Code, exportEnv.Message)
	}
	var exportBody struct {
		URL      string `json:"url"`
		RowCount int    `json:"row_count"`
	}
	testutil.DecodeData(t, exportEnv, &exportBody)
	if exportBody.URL == "" {
		t.Fatalf("expected export presigned url")
	}
	if exportBody.RowCount < 1 {
		t.Fatalf("expected at least one exported row, got %d", exportBody.RowCount)
	}

	reportEnv := testutil.Request(t, "POST", "/api/v1/workforce/transfers/report", hrAdminToken, map[string]any{
		"search": "BXFER1",
	})
	if reportEnv.Code != 0 {
		t.Fatalf("report transfers: code=%d message=%s", reportEnv.Code, reportEnv.Message)
	}
	var reportBody struct {
		URL string `json:"url"`
	}
	testutil.DecodeData(t, reportEnv, &reportBody)
	if reportBody.URL == "" {
		t.Fatalf("expected report presigned url")
	}
}

// TestTransferBoardExportRequiresReasonCode mirrors the equivalent termination board check —
// export must reject a missing reason_code with a validation error, not silently proceed.
func TestTransferBoardExportRequiresReasonCode(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)

	exportEnv := testutil.Request(t, "POST", "/api/v1/workforce/transfers/export", hrAdminToken, map[string]any{
		"format": "csv",
	})
	if exportEnv.Code == 0 {
		t.Fatalf("expected export without reason_code to fail validation, got success")
	}
}

// TestTransferBoardExportDeniedForHROfficer confirms the RBAC asymmetry: HR_OFFICER can read the
// list/report but not export (matching the terminations board's role split in rbac.go).
func TestTransferBoardExportDeniedForHROfficer(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrOfficerToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHROfficer)

	listEnv := testutil.Request(t, "GET", "/api/v1/workforce/transfers", hrOfficerToken, nil)
	if listEnv.Code != 0 {
		t.Fatalf("expected HR_OFFICER to read the transfer list, got code=%d message=%s", listEnv.Code, listEnv.Message)
	}

	reportEnv := testutil.Request(t, "POST", "/api/v1/workforce/transfers/report", hrOfficerToken, map[string]any{})
	if reportEnv.Code != 0 {
		t.Fatalf("expected HR_OFFICER to generate a transfer report, got code=%d message=%s", reportEnv.Code, reportEnv.Message)
	}

	exportEnv := testutil.Request(t, "POST", "/api/v1/workforce/transfers/export", hrOfficerToken, map[string]any{
		"reason_code": "ROUTINE_AUDIT",
	})
	if exportEnv.Code == 0 {
		t.Fatalf("expected HR_OFFICER to be denied transfer export, got success")
	}
}
