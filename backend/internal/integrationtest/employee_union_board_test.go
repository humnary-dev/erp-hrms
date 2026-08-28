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

func TestEmployeeUnionBoardListExportReport(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)

	unionID := uuid.NewString()
	if err := dbkit.TransactionAsRole(ctx, tenant.ID, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "tbl_union").Data(g.Map{
			"id":             unionID,
			"tenant_id":      tenant.ID,
			"name":           "Integration Test Union",
			"local_no":       "ITU-01",
			"contribute_fee": 1.00,
		}).Insert()
		return err
	}); err != nil {
		t.Fatalf("seed union master: %v", err)
	}

	createEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken,
		newEmployeePayload(tenant, "BUNION1", "NIDUNION", "+85512340301"))
	if createEnv.Code != 0 {
		t.Fatalf("create employee: code=%d message=%s", createEnv.Code, createEnv.Message)
	}
	var created struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, createEnv, &created)

	joinedDate := time.Now().Format("2006-01-02")
	addEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees/"+created.ID+"/unions", hrAdminToken, map[string]any{
		"union_id":       unionID,
		"date_of_joined": joinedDate,
	})
	if addEnv.Code != 0 {
		t.Fatalf("add union membership: code=%d message=%s", addEnv.Code, addEnv.Message)
	}

	listEnv := testutil.Request(t, "GET", "/api/v1/workforce/employee-unions?search=BUNION1&union_id="+unionID, hrAdminToken, nil)
	if listEnv.Code != 0 {
		t.Fatalf("list employee union board: code=%d message=%s", listEnv.Code, listEnv.Message)
	}
	var listBody struct {
		Data []struct {
			EmployeeID string `json:"employee_id"`
			IsActive   bool   `json:"is_active"`
		} `json:"data"`
	}
	testutil.DecodeData(t, listEnv, &listBody)
	found := false
	for _, row := range listBody.Data {
		if row.EmployeeID == created.ID {
			found = true
			if !row.IsActive {
				t.Fatalf("expected active union membership by default")
			}
		}
	}
	if !found {
		t.Fatalf("union membership not found on board")
	}

	exportEnv := testutil.Request(t, "POST", "/api/v1/workforce/employee-unions/export", hrAdminToken, map[string]any{
		"reason_code":        "ROUTINE_AUDIT",
		"format":             "csv",
		"union_id":           unionID,
		"date_of_joined_from": joinedDate,
		"date_of_joined_to":   joinedDate,
		"search":             "BUNION1",
	})
	if exportEnv.Code != 0 {
		t.Fatalf("export employee union board: code=%d message=%s", exportEnv.Code, exportEnv.Message)
	}
	var exportBody struct {
		URL      string `json:"url"`
		RowCount int    `json:"row_count"`
	}
	testutil.DecodeData(t, exportEnv, &exportBody)
	if exportBody.URL == "" || exportBody.RowCount < 1 {
		t.Fatalf("expected export url and rows")
	}

	reportEnv := testutil.Request(t, "POST", "/api/v1/workforce/employee-unions/report", hrAdminToken, map[string]any{
		"search": "BUNION1",
	})
	if reportEnv.Code != 0 {
		t.Fatalf("report employee union board: code=%d message=%s", reportEnv.Code, reportEnv.Message)
	}
	var reportBody struct {
		URL string `json:"url"`
	}
	testutil.DecodeData(t, reportEnv, &reportBody)
	if reportBody.URL == "" {
		t.Fatalf("expected report presigned url")
	}
}
