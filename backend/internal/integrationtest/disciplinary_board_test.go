package integrationtest

import (
	"testing"
	"time"

	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/testutil"
)

func TestDisciplinaryBoardListExportReport(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)

	createEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken,
		newEmployeePayload(tenant, "BDISC1", "NIDBDSC1", "+85512340201"))
	if createEnv.Code != 0 {
		t.Fatalf("create employee: code=%d message=%s", createEnv.Code, createEnv.Message)
	}
	var created struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, createEnv, &created)

	incidentDate := time.Now().Format("2006-01-02")
	createDiscEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees/"+created.ID+"/disciplinary-records", hrAdminToken, map[string]any{
		"department_id":     tenant.DepartmentID,
		"record_type":       "WRITTEN_WARNING",
		"severity":          "MEDIUM",
		"incident_date":     incidentDate,
		"violation_summary": "integration test disciplinary board record",
		"description":       "board list/export/report test",
	})
	if createDiscEnv.Code != 0 {
		t.Fatalf("create disciplinary record: code=%d message=%s", createDiscEnv.Code, createDiscEnv.Message)
	}

	listEnv := testutil.Request(t, "GET", "/api/v1/workforce/disciplinary-board?search=BDISC1&department_id="+tenant.DepartmentID, hrAdminToken, nil)
	if listEnv.Code != 0 {
		t.Fatalf("list disciplinary board: code=%d message=%s", listEnv.Code, listEnv.Message)
	}
	var listBody struct {
		Data []struct {
			EmployeeID       string `json:"employee_id"`
			RecordType       string `json:"record_type"`
			ViolationSummary string `json:"violation_summary"`
		} `json:"data"`
	}
	testutil.DecodeData(t, listEnv, &listBody)
	found := false
	for _, row := range listBody.Data {
		if row.EmployeeID == created.ID {
			found = true
			if row.RecordType != "WRITTEN_WARNING" {
				t.Fatalf("expected record_type WRITTEN_WARNING, got %q", row.RecordType)
			}
		}
	}
	if !found {
		t.Fatalf("disciplinary record not found in board list")
	}

	exportEnv := testutil.Request(t, "POST", "/api/v1/workforce/disciplinary-board/export", hrAdminToken, map[string]any{
		"reason_code":        "ROUTINE_AUDIT",
		"format":             "csv",
		"incident_date_from": incidentDate,
		"incident_date_to":   incidentDate,
		"search":             "BDISC1",
	})
	if exportEnv.Code != 0 {
		t.Fatalf("export disciplinary board: code=%d message=%s", exportEnv.Code, exportEnv.Message)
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

	reportEnv := testutil.Request(t, "POST", "/api/v1/workforce/disciplinary-board/report", hrAdminToken, map[string]any{
		"search": "BDISC1",
	})
	if reportEnv.Code != 0 {
		t.Fatalf("report disciplinary board: code=%d message=%s", reportEnv.Code, reportEnv.Message)
	}
	var reportBody struct {
		URL string `json:"url"`
	}
	testutil.DecodeData(t, reportEnv, &reportBody)
	if reportBody.URL == "" {
		t.Fatalf("expected report presigned url")
	}
}
