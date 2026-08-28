package integrationtest

import (
	"context"
	"testing"
	"time"

	"github.com/gogf/gf/v2/frame/g"

	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/testutil"
)

func TestTerminationBoardListAndReinstateRestoresPreviousStatus(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)

	createEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken,
		newEmployeePayload(tenant, "BTERM1", "NIDTERM1", "+85512340101"))
	if createEnv.Code != 0 {
		t.Fatalf("create employee: code=%d message=%s", createEnv.Code, createEnv.Message)
	}
	var created struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, createEnv, &created)

	if err := dbkit.TransactionAsRole(ctx, tenant.ID, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "employees").Where("id", created.ID).
			Data(g.Map{"employee_status": "PROBATION"}).Update()
		return err
	}); err != nil {
		t.Fatalf("set probation status: %v", err)
	}

	termDate := time.Now().Format("2006-01-02")
	termEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees/"+created.ID+"/terminate", hrAdminToken, map[string]any{
		"termination_date":   termDate,
		"termination_type":   "RESIGNED",
		"termination_reason": "integration test termination for board",
	})
	if termEnv.Code != 0 {
		t.Fatalf("terminate employee: code=%d message=%s", termEnv.Code, termEnv.Message)
	}

	listEnv := testutil.Request(t, "GET", "/api/v1/workforce/terminations?termination_type=RESIGNED&without_notice=true", hrAdminToken, nil)
	if listEnv.Code != 0 {
		t.Fatalf("list terminations: code=%d message=%s", listEnv.Code, listEnv.Message)
	}
	var listBody struct {
		Data []struct {
			EmployeeID      string `json:"employee_id"`
			PreviousStatus  string `json:"previous_status"`
			TerminationType string `json:"termination_type"`
			NoticeDate      string `json:"notice_date"`
		} `json:"data"`
	}
	testutil.DecodeData(t, listEnv, &listBody)
	found := false
	for _, row := range listBody.Data {
		if row.EmployeeID == created.ID {
			found = true
			if row.PreviousStatus != "PROBATION" {
				t.Fatalf("expected previous_status PROBATION, got %q", row.PreviousStatus)
			}
			if row.NoticeDate != "" {
				t.Fatalf("expected without_notice filter to exclude rows with notice_date")
			}
		}
	}
	if !found {
		t.Fatalf("terminated employee not found in termination board list")
	}

	exportEnv := testutil.Request(t, "POST", "/api/v1/workforce/terminations/export", hrAdminToken, map[string]any{
		"reason_code":        "ROUTINE_AUDIT",
		"format":             "csv",
		"termination_type":   "RESIGNED",
		"termination_date_from": termDate,
		"termination_date_to":   termDate,
		"search":             "BTERM1",
	})
	if exportEnv.Code != 0 {
		t.Fatalf("export terminations: code=%d message=%s", exportEnv.Code, exportEnv.Message)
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

	reportEnv := testutil.Request(t, "POST", "/api/v1/workforce/terminations/report", hrAdminToken, map[string]any{
		"search": "BTERM1",
	})
	if reportEnv.Code != 0 {
		t.Fatalf("report terminations: code=%d message=%s", reportEnv.Code, reportEnv.Message)
	}
	var reportBody struct {
		URL string `json:"url"`
	}
	testutil.DecodeData(t, reportEnv, &reportBody)
	if reportBody.URL == "" {
		t.Fatalf("expected report presigned url")
	}

	reinstateEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees/"+created.ID+"/reinstate", hrAdminToken, map[string]any{
		"reason": "integration test reinstatement restores probation",
	})
	if reinstateEnv.Code != 0 {
		t.Fatalf("reinstate employee: code=%d message=%s", reinstateEnv.Code, reinstateEnv.Message)
	}
	var reinstated struct {
		EmployeeStatus string `json:"employee_status"`
	}
	testutil.DecodeData(t, reinstateEnv, &reinstated)
	if reinstated.EmployeeStatus != "PROBATION" {
		t.Fatalf("expected reinstated status PROBATION, got %q", reinstated.EmployeeStatus)
	}

	listAfterEnv := testutil.Request(t, "GET", "/api/v1/workforce/terminations?search=BTERM1", hrAdminToken, nil)
	if listAfterEnv.Code != 0 {
		t.Fatalf("list terminations after reinstate: code=%d message=%s", listAfterEnv.Code, listAfterEnv.Message)
	}
	testutil.DecodeData(t, listAfterEnv, &listBody)
	for _, row := range listBody.Data {
		if row.EmployeeID == created.ID {
			t.Fatalf("expected termination row removed after reinstate")
		}
	}
}
