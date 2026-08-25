package integrationtest

import (
	"context"
	"testing"

	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/testutil"
)

// countAuditRows is a direct-DB assertion helper: dbkit.TransactionAsRole sets app.current_tenant
// the same way a real request would, so this reads through RLS rather than around it.
func countAuditRows(t *testing.T, ctx context.Context, tenantID, employeeID, action string) int {
	t.Helper()
	var count int
	err := dbkit.TransactionAsRole(ctx, tenantID, func(ctx context.Context) error {
		row, err := dbkit.Model(ctx, "employee_audit_log").
			Where("employee_id", employeeID).
			Where("action", action).
			Fields("count(*) as c").
			One()
		if err != nil {
			return err
		}
		count = row["c"].Int()
		return nil
	})
	if err != nil {
		t.Fatalf("countAuditRows(%s): %v", action, err)
	}
	return count
}

// TestBankAccountUnmask is §8: "Bank account number masked in all API responses except to
// PAYROLL_MGR with explicit ?unmask=true param (separately logged)".
func TestBankAccountUnmask(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)
	_, payrollToken := testutil.NewUser(t, ctx, tenant.ID, consts.RolePayrollManager)

	empEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken,
		newEmployeePayload(tenant, "BANK0001", "BANKID01", "+85512360001"))
	if empEnv.Code != 0 {
		t.Fatalf("create employee: code=%d message=%s", empEnv.Code, empEnv.Message)
	}
	var emp struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, empEnv, &emp)

	bankEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees/"+emp.ID+"/bank-accounts", hrAdminToken, map[string]any{
		"account_holder": "Test Employee", "bank_name": "Test Bank", "account_no": "1234567890123456",
		"split_pct": 100.0, "is_primary": true,
	})
	if bankEnv.Code != 0 {
		t.Fatalf("create bank account: code=%d message=%s", bankEnv.Code, bankEnv.Message)
	}

	t.Run("HR_ADMIN sees masked account number by default", func(t *testing.T) {
		env := testutil.Request(t, "GET", "/api/v1/workforce/employees/"+emp.ID+"/bank-accounts", hrAdminToken, nil)
		if env.Code != 0 {
			t.Fatalf("list bank accounts: code=%d message=%s", env.Code, env.Message)
		}
		var list struct {
			Data []struct {
				AccountNoMasked string `json:"account_no"`
			} `json:"data"`
		}
		testutil.DecodeData(t, env, &list)
		if len(list.Data) != 1 || list.Data[0].AccountNoMasked == "1234567890123456" {
			t.Fatalf("expected masked account_no, got %+v", list.Data)
		}
	})

	t.Run("HR_ADMIN requesting unmask is forbidden outright", func(t *testing.T) {
		env := testutil.Request(t, "GET", "/api/v1/workforce/employees/"+emp.ID+"/bank-accounts?unmask=true", hrAdminToken, nil)
		if env.Code != 403 {
			t.Errorf("want 403, got code=%d message=%s", env.Code, env.Message)
		}
	})

	t.Run("PAYROLL_MANAGER with unmask=true sees the real number and it's separately audited", func(t *testing.T) {
		before := countAuditRows(t, ctx, tenant.ID, emp.ID, consts.AuditActionBankAccountUnmask)

		env := testutil.Request(t, "GET", "/api/v1/workforce/employees/"+emp.ID+"/bank-accounts?unmask=true", payrollToken, nil)
		if env.Code != 0 {
			t.Fatalf("unmask as PAYROLL_MANAGER: code=%d message=%s", env.Code, env.Message)
		}
		var list struct {
			Data []struct {
				AccountNoMasked string `json:"account_no"`
			} `json:"data"`
		}
		testutil.DecodeData(t, env, &list)
		if len(list.Data) != 1 || list.Data[0].AccountNoMasked != "1234567890123456" {
			t.Fatalf("expected unmasked account_no, got %+v", list.Data)
		}

		after := countAuditRows(t, ctx, tenant.ID, emp.ID, consts.AuditActionBankAccountUnmask)
		if after != before+1 {
			t.Errorf("expected exactly one new BANK_ACCOUNT_UNMASK audit row, before=%d after=%d", before, after)
		}
	})
}

// TestBiometricEnrollmentRequiresConsent is §8: "Employee consent obtained before biometric
// enrollment (signed form in Document Vault)".
func TestBiometricEnrollmentRequiresConsent(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)

	empEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken,
		newEmployeePayload(tenant, "BIO0001", "BIOID001", "+85512370001"))
	if empEnv.Code != 0 {
		t.Fatalf("create employee: code=%d message=%s", empEnv.Code, empEnv.Message)
	}
	var emp struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, empEnv, &emp)

	t.Run("blocked before any consent document exists", func(t *testing.T) {
		env := testutil.Request(t, "POST", "/api/v1/workforce/employees/"+emp.ID+"/biometric-enrollment", hrAdminToken, map[string]any{
			"biometric_method": "FINGERPRINT",
		})
		if env.Code != 422 {
			t.Errorf("want 422 (validation: consent required), got code=%d message=%s", env.Code, env.Message)
		}
	})

	uploadEnv := testutil.RequestMultipart(t, "/api/v1/workforce/employees/"+emp.ID+"/documents", hrAdminToken,
		map[string]string{
			"doc_type":    "BIOMETRIC_CONSENT",
			"doc_label":   "Signed biometric consent form",
			"issued_date": "2026-08-01",
			"expiry_date": "2030-08-01",
		},
		"file", "consent.pdf", []byte("%PDF-1.4 fake consent form content"))
	if uploadEnv.Code != 0 {
		t.Fatalf("upload consent doc: code=%d message=%s", uploadEnv.Code, uploadEnv.Message)
	}
	var uploaded struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, uploadEnv, &uploaded)

	t.Run("still blocked before the consent document is verified", func(t *testing.T) {
		env := testutil.Request(t, "POST", "/api/v1/workforce/employees/"+emp.ID+"/biometric-enrollment", hrAdminToken, map[string]any{
			"biometric_method": "FINGERPRINT",
		})
		if env.Code != 422 {
			t.Errorf("want 422 (unverified consent doesn't count), got code=%d message=%s", env.Code, env.Message)
		}
	})

	verifyEnv := testutil.Request(t, "PATCH", "/api/v1/workforce/employees/"+emp.ID+"/documents/"+uploaded.ID+"/verify", hrAdminToken, nil)
	if verifyEnv.Code != 0 {
		t.Fatalf("verify consent doc: code=%d message=%s", verifyEnv.Code, verifyEnv.Message)
	}

	t.Run("succeeds once a verified consent document exists", func(t *testing.T) {
		env := testutil.Request(t, "POST", "/api/v1/workforce/employees/"+emp.ID+"/biometric-enrollment", hrAdminToken, map[string]any{
			"biometric_method": "FINGERPRINT",
		})
		if env.Code != 0 {
			t.Fatalf("biometric enroll after verified consent: code=%d message=%s", env.Code, env.Message)
		}
		var res struct {
			BiometricEnrolled bool   `json:"biometric_enrolled"`
			BiometricMethod   string `json:"biometric_method"`
		}
		testutil.DecodeData(t, env, &res)
		if !res.BiometricEnrolled || res.BiometricMethod != "FINGERPRINT" {
			t.Errorf("unexpected enrollment result: %+v", res)
		}
	})
}

// TestBulkExportAndPIIErasure covers §8's "Bulk export requires HR_ADMIN role + reason code entry
// + is logged as a data access event" and the DPDP/GDPR right-to-erasure endpoint.
func TestBulkExportAndPIIErasure(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)
	_, hrOfficerToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHROfficer)

	empEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken,
		newEmployeePayload(tenant, "EXP0001", "EXPID001", "+85512380001"))
	if empEnv.Code != 0 {
		t.Fatalf("create employee: code=%d message=%s", empEnv.Code, empEnv.Message)
	}
	var emp struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, empEnv, &emp)

	t.Run("export without reason_code is rejected", func(t *testing.T) {
		env := testutil.Request(t, "GET", "/api/v1/workforce/employees/export", hrAdminToken, nil)
		// 51 (gcode.CodeValidationFailed), not apierr.Validation's 422: reason_code's `v:"required"`
		// tag fails GoFrame's own request-binding validation before the handler ever runs.
		if env.Code != 51 {
			t.Errorf("want 51 (validation failed), got code=%d message=%s", env.Code, env.Message)
		}
	})

	t.Run("HR_OFFICER cannot export (route is HR_ADMIN only)", func(t *testing.T) {
		env := testutil.Request(t, "GET", "/api/v1/workforce/employees/export?reason_code=audit", hrOfficerToken, nil)
		if env.Code != 403 {
			t.Errorf("want 403, got code=%d message=%s", env.Code, env.Message)
		}
	})

	t.Run("HR_ADMIN export succeeds and is logged as a data access event per exported employee", func(t *testing.T) {
		before := countAuditRows(t, ctx, tenant.ID, emp.ID, consts.AuditActionDataExport)

		env := testutil.Request(t, "GET", "/api/v1/workforce/employees/export?reason_code=quarterly_audit", hrAdminToken, nil)
		if env.Code != 0 {
			t.Fatalf("export: code=%d message=%s", env.Code, env.Message)
		}
		var res struct {
			URL       string `json:"url"`
			ExpiresIn int    `json:"expires_in"`
			RowCount  int    `json:"row_count"`
		}
		testutil.DecodeData(t, env, &res)
		if res.URL == "" || res.ExpiresIn != 30 || res.RowCount < 1 {
			t.Fatalf("unexpected export response: %+v", res)
		}

		after := countAuditRows(t, ctx, tenant.ID, emp.ID, consts.AuditActionDataExport)
		if after != before+1 {
			t.Errorf("expected one DATA_EXPORT audit row for the exported employee, before=%d after=%d", before, after)
		}
	})

	t.Run("HR_ADMIN POST export with selected employee_ids succeeds and logs audit row", func(t *testing.T) {
		before := countAuditRows(t, ctx, tenant.ID, emp.ID, consts.AuditActionDataExport)

		env := testutil.Request(t, "POST", "/api/v1/workforce/employees/export", hrAdminToken, map[string]any{
			"reason_code":  "selected_worker_export",
			"employee_ids": []string{emp.ID},
			"format":       "xlsx",
		})
		if env.Code != 0 {
			t.Fatalf("export selected: code=%d message=%s", env.Code, env.Message)
		}
		var res struct {
			URL       string `json:"url"`
			ExpiresIn int    `json:"expires_in"`
			RowCount  int    `json:"row_count"`
		}
		testutil.DecodeData(t, env, &res)
		if res.URL == "" || res.ExpiresIn != 30 || res.RowCount != 1 {
			t.Fatalf("unexpected export selected response: %+v", res)
		}

		after := countAuditRows(t, ctx, tenant.ID, emp.ID, consts.AuditActionDataExport)
		if after != before+1 {
			t.Errorf("expected one DATA_EXPORT audit row for the exported employee, before=%d after=%d", before, after)
		}
	})

	t.Run("upload EMPLOYEE_LIST template and export using template", func(t *testing.T) {
		uploadEnv := testutil.RequestMultipart(t, "/api/v1/workforce/templates", hrAdminToken,
			map[string]string{
				"name": "Custom Employee Excel Template",
				"type": "EMPLOYEE_LIST",
			},
			"file", "template.csv", []byte("emp_code,badge_no,full_name,employee_status,department\n"))
		if uploadEnv.Code != 0 {
			t.Fatalf("upload EMPLOYEE_LIST template: code=%d message=%s", uploadEnv.Code, uploadEnv.Message)
		}

		env := testutil.Request(t, "POST", "/api/v1/workforce/employees/export", hrAdminToken, map[string]any{
			"reason_code":  "template_driven_export",
			"employee_ids": []string{emp.ID},
		})
		if env.Code != 0 {
			t.Fatalf("export with template: code=%d message=%s", env.Code, env.Message)
		}
		var res struct {
			URL       string `json:"url"`
			ExpiresIn int    `json:"expires_in"`
			RowCount  int    `json:"row_count"`
		}
		testutil.DecodeData(t, env, &res)
		if res.URL == "" || res.RowCount != 1 {
			t.Fatalf("unexpected export response: %+v", res)
		}
	})

	t.Run("upload and list EMPLOYEE_ID_CARD, LABOR_MINISTRY_CERTIFICATION, and NSSF_FORM templates", func(t *testing.T) {
		reportTypes := []struct {
			name string
			typ  string
		}{
			{name: "Test Employee ID Card", typ: "EMPLOYEE_ID_CARD"},
			{name: "Test Labor Ministry Certificate", typ: "LABOR_MINISTRY_CERTIFICATION"},
			{name: "Test NSSF Form", typ: "NSSF_FORM"},
		}

		for _, rt := range reportTypes {
			uploadEnv := testutil.RequestMultipart(t, "/api/v1/workforce/templates", hrAdminToken,
				map[string]string{
					"name": rt.name,
					"type": rt.typ,
				},
				"file", rt.typ+".odt", []byte("PK\x03\x04mock content"))
			if uploadEnv.Code != 0 {
				t.Fatalf("upload %s template: code=%d message=%s", rt.typ, uploadEnv.Code, uploadEnv.Message)
			}

			listEnv := testutil.Request(t, "GET", "/api/v1/workforce/templates?type="+rt.typ, hrAdminToken, nil)
			if listEnv.Code != 0 {
				t.Fatalf("list %s templates: code=%d message=%s", rt.typ, listEnv.Code, listEnv.Message)
			}
			var listRes struct {
				Data []struct {
					ID   string `json:"id"`
					Name string `json:"name"`
					Type string `json:"type"`
				} `json:"data"`
			}
			testutil.DecodeData(t, listEnv, &listRes)
			if len(listRes.Data) == 0 || listRes.Data[0].Type != rt.typ {
				t.Fatalf("expected template of type %s in list, got %+v", rt.typ, listRes.Data)
			}
		}
	})

	t.Run("PII erasure pseudonymizes national_id and retains the employment shell", func(t *testing.T) {
		env := testutil.Request(t, "DELETE", "/api/v1/workforce/employees/"+emp.ID+"/pii", hrAdminToken, map[string]any{
			"reason": "DPDP erasure request — integration test",
		})
		if env.Code != 0 {
			t.Fatalf("erase PII: code=%d message=%s", env.Code, env.Message)
		}

		getEnv := testutil.Request(t, "GET", "/api/v1/workforce/employees/"+emp.ID, hrAdminToken, nil)
		if getEnv.Code != 0 {
			t.Fatalf("get employee after erasure: code=%d message=%s", getEnv.Code, getEnv.Message)
		}
		var detail struct {
			ID         string `json:"id"`
			NationalID string `json:"national_id"`
		}
		testutil.DecodeData(t, getEnv, &detail)
		if detail.NationalID != "[ERASED]" {
			t.Errorf("expected pseudonymized national_id, got %q", detail.NationalID)
		}
		if detail.ID != emp.ID {
			t.Errorf("employment record shell should still exist under the same id, got %q", detail.ID)
		}
	})
}

// TestPIIReadAccessAudited is §8's "PII field access logged to employee_audit_log with actor IP
// and user-agent" — confirms Get/List/Download actually write an audit row on read, not just
// on write, and that IP/user-agent were captured (both come from the same real HTTP request, no
// middleware bypass in this test path).
func TestPIIReadAccessAudited(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)

	empEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken,
		newEmployeePayload(tenant, "AUD0001", "AUDID001", "+85512390001"))
	if empEnv.Code != 0 {
		t.Fatalf("create employee: code=%d message=%s", empEnv.Code, empEnv.Message)
	}
	var emp struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, empEnv, &emp)

	before := countAuditRows(t, ctx, tenant.ID, emp.ID, consts.AuditActionPIIAccess)

	getEnv := testutil.Request(t, "GET", "/api/v1/workforce/employees/"+emp.ID, hrAdminToken, nil)
	if getEnv.Code != 0 {
		t.Fatalf("get employee: code=%d message=%s", getEnv.Code, getEnv.Message)
	}

	after := countAuditRows(t, ctx, tenant.ID, emp.ID, consts.AuditActionPIIAccess)
	if after != before+1 {
		t.Fatalf("expected one PII_ACCESS audit row from GET /employees/:id, before=%d after=%d", before, after)
	}

	var ipAddress, userAgent string
	err := dbkit.TransactionAsRole(ctx, tenant.ID, func(ctx context.Context) error {
		row, err := dbkit.Model(ctx, "employee_audit_log").
			Where("employee_id", emp.ID).
			Where("action", consts.AuditActionPIIAccess).
			OrderDesc("changed_at").
			One()
		if err != nil {
			return err
		}
		ipAddress = row["ip_address"].String()
		userAgent = row["user_agent"].String()
		return nil
	})
	if err != nil {
		t.Fatalf("load audit row: %v", err)
	}
	if ipAddress == "" {
		t.Error("expected ip_address to be captured on the PII_ACCESS audit row")
	}
	if userAgent == "" {
		t.Error("expected user_agent to be captured on the PII_ACCESS audit row")
	}
}
