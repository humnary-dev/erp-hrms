package integrationtest

import (
	"testing"
	"time"

	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/testutil"
)

func TestEmployeeDocumentBoardListExportReport(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)

	createEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken,
		newEmployeePayload(tenant, "BDOC1", "NIDBDOC1", "+85512340202"))
	if createEnv.Code != 0 {
		t.Fatalf("create employee: code=%d message=%s", createEnv.Code, createEnv.Message)
	}
	var created struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, createEnv, &created)

	expiryDate := time.Now().AddDate(0, 0, 20).Format("2006-01-02")
	uploadEnv := testutil.RequestMultipart(t, "/api/v1/workforce/employees/"+created.ID+"/documents", hrAdminToken,
		map[string]string{
			"doc_type":    "PASSPORT",
			"doc_label":   "Passport",
			"doc_no":      "P123456",
			"expiry_date": expiryDate,
		},
		"file", "passport.pdf", []byte("%PDF-1.4 test passport content"))
	if uploadEnv.Code != 0 {
		t.Fatalf("upload document: code=%d message=%s", uploadEnv.Code, uploadEnv.Message)
	}

	noExpiryEnv := testutil.RequestMultipart(t, "/api/v1/workforce/employees/"+created.ID+"/documents", hrAdminToken,
		map[string]string{
			"doc_type":  "BANK_PROOF",
			"doc_label": "Bank proof",
		},
		"file", "bank.pdf", []byte("%PDF-1.4 test bank proof"))
	if noExpiryEnv.Code != 0 {
		t.Fatalf("upload non-expiring document: code=%d message=%s", noExpiryEnv.Code, noExpiryEnv.Message)
	}

	listEnv := testutil.Request(t, "GET", "/api/v1/workforce/employee-documents?search=BDOC1", hrAdminToken, nil)
	if listEnv.Code != 0 {
		t.Fatalf("list employee document board: code=%d message=%s", listEnv.Code, listEnv.Message)
	}
	var listBody struct {
		Data []struct {
			EmployeeID string `json:"employee_id"`
			DocType    string `json:"doc_type"`
			DocNo      string `json:"doc_no"`
			ExpiryDate string `json:"expiry_date"`
		} `json:"data"`
	}
	testutil.DecodeData(t, listEnv, &listBody)
	found := false
	for _, row := range listBody.Data {
		if row.EmployeeID == created.ID {
			if row.DocType == "BANK_PROOF" {
				t.Fatalf("non-expiring BANK_PROOF should not appear on employee document board")
			}
			if row.DocType == "PASSPORT" {
				found = true
				if row.DocNo != "P123456" {
					t.Fatalf("expected doc_no P123456, got %q", row.DocNo)
				}
				if row.ExpiryDate == "" {
					t.Fatalf("expected expiry_date on board row")
				}
			}
		}
	}
	if !found {
		t.Fatalf("document not found in board list")
	}

	exportEnv := testutil.Request(t, "POST", "/api/v1/workforce/employee-documents/export", hrAdminToken, map[string]any{
		"reason_code": "ROUTINE_AUDIT",
		"format":      "csv",
		"doc_type":    "PASSPORT",
		"search":      "BDOC1",
	})
	if exportEnv.Code != 0 {
		t.Fatalf("export employee document board: code=%d message=%s", exportEnv.Code, exportEnv.Message)
	}
	var exportBody struct {
		URL      string `json:"url"`
		RowCount int    `json:"row_count"`
	}
	testutil.DecodeData(t, exportEnv, &exportBody)
	if exportBody.URL == "" {
		t.Fatalf("expected export URL")
	}
	if exportBody.RowCount < 1 {
		t.Fatalf("expected at least 1 export row, got %d", exportBody.RowCount)
	}

	reportEnv := testutil.Request(t, "POST", "/api/v1/workforce/employee-documents/report", hrAdminToken, map[string]any{
		"doc_type": "PASSPORT",
		"search":   "BDOC1",
	})
	if reportEnv.Code != 0 {
		t.Fatalf("report employee document board: code=%d message=%s", reportEnv.Code, reportEnv.Message)
	}
	var reportBody struct {
		URL      string `json:"url"`
		RowCount int    `json:"row_count"`
	}
	testutil.DecodeData(t, reportEnv, &reportBody)
	if reportBody.URL == "" {
		t.Fatalf("expected report URL")
	}
	if reportBody.RowCount < 1 {
		t.Fatalf("expected at least 1 report row, got %d", reportBody.RowCount)
	}
}
