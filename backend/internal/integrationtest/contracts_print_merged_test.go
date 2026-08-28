package integrationtest

import (
	"bytes"
	"context"
	"testing"
	"time"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/testutil"
	"github.com/factoryhrms/hrms-backend/utility/storage"
)

// TestContractsPrintMerged_ReusesStoredReport guards the fix in
// todos/Contract_Renewal_Pregenerate_And_Cache_Batch_Merge_backend.md: ContractsPrintMerged must
// reuse an already-generated report (tbl_employee_contract.report_file_url) instead of always
// re-running mail-merge + LibreOffice conversion for every contract on every merge request.
//
// This contract type deliberately has NO template_id set, so if the cache check were missing (the
// pre-fix behavior — ContractsPrintMerged called generateContractPdfForContract unconditionally),
// generation would fail with "no document template is selected" and the employee would be skipped.
// Success here is only possible if the stored report was actually reused.
func TestContractsPrintMerged_ReusesStoredReport(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	hrAdminID, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)

	contractTypeID := uuid.NewString()
	err := dbkit.TransactionAsRole(ctx, tenant.ID, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "tbl_employment_contract").Data(g.Map{
			"id": contractTypeID, "tenant_id": tenant.ID, "code": "FDC_NOTPL", "name": "FDC No Template",
			"default_duration_months": 6, "is_active": true, "display_order": 4,
			// template_id intentionally left unset.
		}).Insert()
		return err
	})
	if err != nil {
		t.Fatalf("seed contract type: %v", err)
	}

	joinDate := time.Now().AddDate(0, -1, 0)
	joinDateStr := joinDate.Format("2006-01-02")
	contractTo := joinDate.AddDate(0, 6, 0)
	contractToStr := contractTo.Format("2006-01-02")

	createEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken, map[string]any{
		"badge_no": "PRM001", "full_name": "Print Merged Cache Test",
		"date_of_birth": "1995-01-01", "national_id": "PRMID001", "mobile_primary": "+85512349201",
		"employment_contract_id": contractTypeID, "basic_wage_monthly": 200.0,
		"join_date": joinDateStr, "plant_id": tenant.PlantID, "department_id": tenant.DepartmentID,
	})
	if createEnv.Code != 0 {
		t.Fatalf("create employee: code=%d message=%s", createEnv.Code, createEnv.Message)
	}
	var emp struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, createEnv, &emp)

	// Seed a stored "report" directly in storage — content doesn't need to be a real PDF, since a
	// successful cache hit never parses it (ContractsPrintMerged fetches it and hands it straight to
	// pdfcpu's merge; using a single employee keeps the merge step from needing a second valid PDF).
	fakePDF := []byte("%PDF-1.4 fake stored report for cache-reuse test")
	reportKey := "tenants/" + tenant.ID + "/employees/" + emp.ID + "/contracts/pregenerated-test.pdf"
	if _, err := storage.Upload(ctx, reportKey, bytes.NewReader(fakePDF), int64(len(fakePDF)), "application/pdf"); err != nil {
		t.Fatalf("seed stored report in storage: %v", err)
	}

	contractID := uuid.NewString()
	err = dbkit.TransactionAsRole(ctx, tenant.ID, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "tbl_employee_contract").Data(g.Map{
			"id": contractID, "tenant_id": tenant.ID, "employee_id": emp.ID,
			"employment_contract_id": contractTypeID, "contract_from": joinDateStr, "contract_to": contractToStr,
			"duration": 6, "status": "ACTIVE", "basic_salary": 200.0,
			"report_file_url": reportKey,
			"created_by":      hrAdminID, "updated_by": hrAdminID,
		}).Insert()
		return err
	})
	if err != nil {
		t.Fatalf("seed active contract with pre-generated report: %v", err)
	}

	mergeEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees/contracts/print-merged", hrAdminToken, map[string]any{
		"employee_ids": []string{emp.ID},
	})
	if mergeEnv.Code != 0 {
		t.Fatalf("print-merged: code=%d message=%s (expected success via cached report reuse, "+
			"since this contract type has no template — a fallback to regeneration would fail)",
			mergeEnv.Code, mergeEnv.Message)
	}
	var res struct {
		TotalEmployees  int `json:"total_employees"`
		MergedEmployees int `json:"merged_employees"`
		SkippedCount    int `json:"skipped_count"`
	}
	testutil.DecodeData(t, mergeEnv, &res)
	if res.MergedEmployees != 1 || res.SkippedCount != 0 {
		t.Fatalf("expected merged_employees=1 skipped_count=0 (cached report reused), got merged=%d skipped=%d",
			res.MergedEmployees, res.SkippedCount)
	}
}
