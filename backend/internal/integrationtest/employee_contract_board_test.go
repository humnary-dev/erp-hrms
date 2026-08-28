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

func TestEmployeeContractBoardListExportReport(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	hrAdminID, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)

	createEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken,
		newEmployeePayload(tenant, "ECON1", "NIDECON1", "+85512340203"))
	if createEnv.Code != 0 {
		t.Fatalf("create employee: code=%d message=%s", createEnv.Code, createEnv.Message)
	}
	var created struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, createEnv, &created)

	contractFrom := time.Now().AddDate(0, -6, 0).Format("2006-01-02")
	contractTo := time.Now().AddDate(0, 0, 20).Format("2006-01-02")
	contractID := uuid.NewString()
	err := dbkit.TransactionAsRole(ctx, tenant.ID, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "tbl_employee_contract").Data(g.Map{
			"id": contractID, "tenant_id": tenant.ID, "employee_id": created.ID,
			"employment_contract_id": tenant.EmploymentContractID,
			"contract_from": contractFrom, "contract_to": contractTo,
			"duration": 6, "status": "ACTIVE", "basic_salary": 250.0,
			"created_by": hrAdminID, "updated_by": hrAdminID,
		}).Insert()
		return err
	})
	if err != nil {
		t.Fatalf("seed contract row: %v", err)
	}

	listEnv := testutil.Request(t, "GET", "/api/v1/workforce/employee-contracts?search=ECON1&status=ACTIVE", hrAdminToken, nil)
	if listEnv.Code != 0 {
		t.Fatalf("list employee contract board: code=%d message=%s", listEnv.Code, listEnv.Message)
	}
	var listBody struct {
		Data []struct {
			ID         string `json:"id"`
			EmployeeID string `json:"employee_id"`
			Status     string `json:"status"`
			ContractTo string `json:"contract_to"`
		} `json:"data"`
	}
	testutil.DecodeData(t, listEnv, &listBody)
	found := false
	for _, row := range listBody.Data {
		if row.ID == contractID {
			found = true
			if row.Status != "ACTIVE" {
				t.Fatalf("expected ACTIVE status, got %q", row.Status)
			}
			if row.ContractTo != contractTo {
				t.Fatalf("expected contract_to %q, got %q", contractTo, row.ContractTo)
			}
		}
	}
	if !found {
		t.Fatalf("expected contract %s on board list", contractID)
	}

	// contract_from range filter — should match the seeded row
	listFromEnv := testutil.Request(t, "GET",
		"/api/v1/workforce/employee-contracts?search=ECON1&status=ACTIVE&contract_from_from="+contractFrom+"&contract_from_to="+contractFrom,
		hrAdminToken, nil)
	if listFromEnv.Code != 0 {
		t.Fatalf("list by contract_from range: code=%d message=%s", listFromEnv.Code, listFromEnv.Message)
	}
	var listFromBody struct {
		Data []struct {
			ID string `json:"id"`
		} `json:"data"`
	}
	testutil.DecodeData(t, listFromEnv, &listFromBody)
	foundByFrom := false
	for _, row := range listFromBody.Data {
		if row.ID == contractID {
			foundByFrom = true
		}
	}
	if !foundByFrom {
		t.Fatalf("expected contract %s when filtering contract_from=%s", contractID, contractFrom)
	}

	// contract_from range that excludes the seeded row
	pastTo := time.Now().AddDate(0, -12, 0).Format("2006-01-02")
	pastFrom := time.Now().AddDate(0, -13, 0).Format("2006-01-02")
	listExcludeEnv := testutil.Request(t, "GET",
		"/api/v1/workforce/employee-contracts?search=ECON1&contract_from_from="+pastFrom+"&contract_from_to="+pastTo,
		hrAdminToken, nil)
	if listExcludeEnv.Code != 0 {
		t.Fatalf("list excluding contract_from range: code=%d message=%s", listExcludeEnv.Code, listExcludeEnv.Message)
	}
	var listExcludeBody struct {
		Data []struct {
			ID string `json:"id"`
		} `json:"data"`
	}
	testutil.DecodeData(t, listExcludeEnv, &listExcludeBody)
	for _, row := range listExcludeBody.Data {
		if row.ID == contractID {
			t.Fatalf("expected contract %s excluded when contract_from outside %s–%s", contractID, pastFrom, pastTo)
		}
	}

	exportEnv := testutil.Request(t, "POST", "/api/v1/workforce/employee-contracts/export", hrAdminToken, map[string]any{
		"reason_code": "ROUTINE_AUDIT",
		"search":      "ECON1",
		"format":      "xlsx",
	})
	if exportEnv.Code != 0 {
		t.Fatalf("export employee contract board: code=%d message=%s", exportEnv.Code, exportEnv.Message)
	}
	var exportBody struct {
		URL      string `json:"url"`
		RowCount int    `json:"row_count"`
	}
	testutil.DecodeData(t, exportEnv, &exportBody)
	if exportBody.URL == "" || exportBody.RowCount < 1 {
		t.Fatalf("unexpected export response: %+v", exportBody)
	}

	reportEnv := testutil.Request(t, "POST", "/api/v1/workforce/employee-contracts/report", hrAdminToken, map[string]any{
		"search": "ECON1",
	})
	if reportEnv.Code != 0 {
		t.Fatalf("report employee contract board: code=%d message=%s", reportEnv.Code, reportEnv.Message)
	}
	var reportBody struct {
		URL      string `json:"url"`
		RowCount int    `json:"row_count"`
	}
	testutil.DecodeData(t, reportEnv, &reportBody)
	if reportBody.URL == "" || reportBody.RowCount < 1 {
		t.Fatalf("unexpected report response: %+v", reportBody)
	}
}
