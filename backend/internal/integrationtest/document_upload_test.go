package integrationtest

import (
	"fmt"
	"testing"

	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/testutil"
)

func TestDocumentUploadValidationAndLifecycle(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)
	_, hrOfficerToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHROfficer)

	empEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken,
		newEmployeePayload(tenant, "DOC001", "DOCNID01", "+85512399001"))
	if empEnv.Code != 0 {
		t.Fatalf("create employee: code=%d message=%s", empEnv.Code, empEnv.Message)
	}
	var emp struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, empEnv, &emp)

	t.Run("upload without doc_type is rejected by validation", func(t *testing.T) {
		uploadEnv := testutil.RequestMultipart(t, "/api/v1/workforce/employees/"+emp.ID+"/documents", hrOfficerToken,
			map[string]string{
				"doc_label": "National ID Document",
			},
			"file", "id_card.pdf", []byte("%PDF-1.4 test document content"))
		if uploadEnv.Code == 0 {
			t.Fatalf("expected validation error when doc_type is missing, got code=0")
		}
	})

	t.Run("upload with empty doc_type is rejected by validation", func(t *testing.T) {
		uploadEnv := testutil.RequestMultipart(t, "/api/v1/workforce/employees/"+emp.ID+"/documents", hrOfficerToken,
			map[string]string{
				"doc_type":  "",
				"doc_label": "National ID Document",
			},
			"file", "id_card.pdf", []byte("%PDF-1.4 test document content"))
		if uploadEnv.Code == 0 {
			t.Fatalf("expected validation error when doc_type is empty, got code=0")
		}
	})

	t.Run("upload without doc_label is rejected by validation", func(t *testing.T) {
		uploadEnv := testutil.RequestMultipart(t, "/api/v1/workforce/employees/"+emp.ID+"/documents", hrOfficerToken,
			map[string]string{
				"doc_type": "NATIONAL_ID",
			},
			"file", "id_card.pdf", []byte("%PDF-1.4 test document content"))
		if uploadEnv.Code == 0 {
			t.Fatalf("expected validation error when doc_label is missing, got code=0")
		}
	})

	t.Run("upload with valid doc_type succeeds for various document types", func(t *testing.T) {
		docTypes := []string{"NATIONAL_ID", "PASSPORT", "DRIVER_LICENSE", "VISA", "MEDICAL_CHECK", "HEALTH_CLEARANCE", "EDUCATION", "OTHER"}

		for _, dt := range docTypes {
			uploadEnv := testutil.RequestMultipart(t, "/api/v1/workforce/employees/"+emp.ID+"/documents", hrOfficerToken,
				map[string]string{
					"doc_type":    dt,
					"doc_label":   fmt.Sprintf("Scan of %s", dt),
					"doc_no":      fmt.Sprintf("NUM-%s-001", dt),
					"issued_date": "2024-01-01",
					"expiry_date": "2028-01-01",
				},
				"file", fmt.Sprintf("%s.pdf", dt), []byte(fmt.Sprintf("%%PDF-1.4 %s document content", dt)))
			if uploadEnv.Code != 0 {
				t.Fatalf("upload doc_type=%s: code=%d message=%s", dt, uploadEnv.Code, uploadEnv.Message)
			}
			var uploaded struct {
				ID       string `json:"id"`
				DocNo    string `json:"doc_no"`
				FileHash string `json:"file_hash"`
			}
			testutil.DecodeData(t, uploadEnv, &uploaded)
			if uploaded.ID == "" || uploaded.FileHash == "" {
				t.Fatalf("expected id and file_hash in upload response, got %+v", uploaded)
			}
		}

		// Verify all uploaded documents exist in list
		listEnv := testutil.Request(t, "GET", "/api/v1/workforce/employees/"+emp.ID+"/documents", hrOfficerToken, nil)
		if listEnv.Code != 0 {
			t.Fatalf("list documents: code=%d message=%s", listEnv.Code, listEnv.Message)
		}
		var listRes struct {
			Data []struct {
				ID        string `json:"id"`
				DocType   string `json:"doc_type"`
				DocLabel  string `json:"doc_label"`
				IsCurrent bool   `json:"is_current"`
			} `json:"data"`
		}
		testutil.DecodeData(t, listEnv, &listRes)
		if len(listRes.Data) < len(docTypes) {
			t.Fatalf("expected at least %d documents, got %d", len(docTypes), len(listRes.Data))
		}
	})

	t.Run("re-uploading same doc_type marks previous version as is_current=false", func(t *testing.T) {
		// First upload
		uploadEnv1 := testutil.RequestMultipart(t, "/api/v1/workforce/employees/"+emp.ID+"/documents", hrOfficerToken,
			map[string]string{
				"doc_type":  "WORK_PERMIT",
				"doc_label": "Work Permit v1",
			},
			"file", "wp_v1.pdf", []byte("%PDF-1.4 WP v1"))
		if uploadEnv1.Code != 0 {
			t.Fatalf("upload v1: code=%d message=%s", uploadEnv1.Code, uploadEnv1.Message)
		}
		var doc1 struct {
			ID string `json:"id"`
		}
		testutil.DecodeData(t, uploadEnv1, &doc1)

		// Second upload of same type
		uploadEnv2 := testutil.RequestMultipart(t, "/api/v1/workforce/employees/"+emp.ID+"/documents", hrOfficerToken,
			map[string]string{
				"doc_type":  "WORK_PERMIT",
				"doc_label": "Work Permit v2",
			},
			"file", "wp_v2.pdf", []byte("%PDF-1.4 WP v2"))
		if uploadEnv2.Code != 0 {
			t.Fatalf("upload v2: code=%d message=%s", uploadEnv2.Code, uploadEnv2.Message)
		}
		var doc2 struct {
			ID string `json:"id"`
		}
		testutil.DecodeData(t, uploadEnv2, &doc2)

		// Verify list state
		listEnv := testutil.Request(t, "GET", "/api/v1/workforce/employees/"+emp.ID+"/documents", hrOfficerToken, nil)
		var listRes struct {
			Data []struct {
				ID        string `json:"id"`
				DocType   string `json:"doc_type"`
				IsCurrent bool   `json:"is_current"`
			} `json:"data"`
		}
		testutil.DecodeData(t, listEnv, &listRes)

		var found1, found2 bool
		for _, item := range listRes.Data {
			if item.ID == doc1.ID {
				found1 = true
				if item.IsCurrent {
					t.Errorf("expected doc1 to have is_current=false after superseding")
				}
			}
			if item.ID == doc2.ID {
				found2 = true
				if !item.IsCurrent {
					t.Errorf("expected doc2 to have is_current=true")
				}
			}
		}
		if !found1 || !found2 {
			t.Fatalf("expected both doc1 and doc2 in list")
		}
	})

	t.Run("detect endpoint accepts doc_type and file", func(t *testing.T) {
		detectEnv := testutil.RequestMultipart(t, "/api/v1/workforce/employees/"+emp.ID+"/documents/detect", hrOfficerToken,
			map[string]string{
				"doc_type": "EDUCATION",
			},
			"file", "degree.pdf", []byte("%PDF-1.4 degree scan"))
		if detectEnv.Code != 0 {
			t.Fatalf("detect: code=%d message=%s", detectEnv.Code, detectEnv.Message)
		}
	})
}
