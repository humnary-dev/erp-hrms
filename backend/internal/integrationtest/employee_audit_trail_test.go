package integrationtest

import (
	"context"
	"fmt"
	"testing"
	"time"

	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/testutil"
)

// latestAuditFieldRow returns the newest employee_audit_log row for employeeID+fieldName
// (UPDATE action). Empty fieldName matches whole-record UPDATE rows (field_name IS NULL).
func latestAuditFieldRow(t *testing.T, ctx context.Context, tenantID, employeeID, fieldName string) (oldValue, newValue, changeReason string, ok bool) {
	t.Helper()
	err := dbkit.TransactionAsRole(ctx, tenantID, func(ctx context.Context) error {
		q := dbkit.Model(ctx, "employee_audit_log").
			Where("employee_id", employeeID).
			Where("action", consts.AuditActionUpdate).
			OrderDesc("changed_at").
			Limit(1)
		if fieldName == "" {
			q = q.WhereNull("field_name")
		} else {
			q = q.Where("field_name", fieldName)
		}
		row, err := q.One()
		if err != nil {
			return err
		}
		if row.IsEmpty() {
			ok = false
			return nil
		}
		oldValue = row["old_value"].String()
		newValue = row["new_value"].String()
		changeReason = row["change_reason"].String()
		ok = true
		return nil
	})
	if err != nil {
		t.Fatalf("latestAuditFieldRow(%q): %v", fieldName, err)
	}
	return oldValue, newValue, changeReason, ok
}

// TestEmployeePatchFieldAuditTrailCoverage is the verification pass for
// todos/Employee_Field_Change_Audit_Trail_Verification_backend.md: every field on
// EmployeePatchReq must produce a matching employee_audit_log row with correct
// field_name / new_value when patched one-at-a-time.
func TestEmployeePatchFieldAuditTrailCoverage(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)

	empEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken,
		newEmployeePayload(tenant, "AUDT0001", "AUDTNID1", "+85512388001"))
	if empEnv.Code != 0 {
		t.Fatalf("create employee: code=%d message=%s", empEnv.Code, empEnv.Message)
	}
	var emp struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, empEnv, &emp)

	// Second employee so reports_to_id has a valid FK target.
	mgrEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken,
		newEmployeePayload(tenant, "AUDT0002", "AUDTNID2", "+85512388002"))
	if mgrEnv.Code != 0 {
		t.Fatalf("create manager: code=%d message=%s", mgrEnv.Code, mgrEnv.Message)
	}
	var mgr struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, mgrEnv, &mgr)

	var nationalityID string
	err := dbkit.TransactionAsRole(ctx, tenant.ID, func(ctx context.Context) error {
		row, err := dbkit.Model(ctx, "tbl_nationality").Fields("id").Limit(1).One()
		if err != nil {
			return err
		}
		if row.IsEmpty() {
			return fmt.Errorf("tbl_nationality is empty — migration 000058 seed missing")
		}
		nationalityID = row["id"].String()
		return nil
	})
	if err != nil {
		t.Fatalf("load nationality: %v", err)
	}

	// One entry per editable EmployeePatchReq field (excludes change_reason). Keep values valid
	// against the DTO validators so a failed PATCH can't look like a missing audit row.
	// PII columns (consts.EncryptedFields) store ciphertext in old_value/new_value — assert
	// presence only, not plaintext equality.
	piiFields := map[string]bool{
		"mobile_primary": true, "mobile_secondary": true, "emergency_contact_mobile": true,
		"address_line1": true, "address_line2": true,
	}
	cases := []struct {
		field string
		value any
		want  string // expected new_value string in audit log (ignored for PII)
	}{
		{"full_name", "Audit Trail Name", "Audit Trail Name"},
		{"preferred_name", "Audy", "Audy"},
		{"gender", "FEMALE", "FEMALE"},
		{"blood_type", "O+", "O+"},
		{"nationality_id", nationalityID, nationalityID},
		{"mobile_primary", "+85512388011", "+85512388011"},
		{"mobile_secondary", "+85512388012", "+85512388012"},
		{"emergency_contact_name", "Emergency Person", "Emergency Person"},
		{"emergency_contact_mobile", "+85512388013", "+85512388013"},
		{"address_line1", "12 Audit St", "12 Audit St"},
		{"address_line2", "Floor 2", "Floor 2"},
		{"city", "Phnom Penh", "Phnom Penh"},
		{"state", "PP", "PP"},
		{"postal_code", "12000", "12000"},
		{"labor_book_no", "LB-AUDIT-1", "LB-AUDIT-1"},
		{"pay_frequency", "WEEKLY", "WEEKLY"},
		{"currency", "KHR", "KHR"},
		{"reports_to_id", mgr.ID, mgr.ID},
		{"hazardous_duty_flag", true, "true"},
		{"nssf_no", "12345678901234", "12345678901234"},
		{"marital_status", "MARRIED", "MARRIED"},
		{"emergency_contact_relationship", "SPOUSE", "SPOUSE"},
		{"is_non_expat", false, "false"},
		{"education_school_name", "Audit University", "Audit University"},
		{"education_degree", "BACHELOR", "BACHELOR"},
		{"education_field_of_study", "CS", "CS"},
		{"education_graduation_date", "2018-06-01", "2018-06-01"},
	}

	for _, tc := range cases {
		t.Run(tc.field, func(t *testing.T) {
			env := testutil.Request(t, "PATCH", "/api/v1/workforce/employees/"+emp.ID, hrAdminToken, map[string]any{
				tc.field:        tc.value,
				"change_reason": "audit trail coverage: " + tc.field,
			})
			if env.Code != 0 {
				t.Fatalf("PATCH %s: code=%d message=%s", tc.field, env.Code, env.Message)
			}
			_, newVal, reason, found := latestAuditFieldRow(t, ctx, tenant.ID, emp.ID, tc.field)
			if !found {
				t.Fatalf("no employee_audit_log UPDATE row for field_name=%q after PATCH", tc.field)
			}
			if piiFields[tc.field] {
				if newVal == "" {
					t.Errorf("field %s: expected non-empty encrypted new_value", tc.field)
				}
			} else if newVal != tc.want {
				t.Errorf("field %s: audit new_value want %q, got %q", tc.field, tc.want, newVal)
			}
			if reason != "audit trail coverage: "+tc.field {
				t.Errorf("field %s: change_reason want %q, got %q", tc.field, "audit trail coverage: "+tc.field, reason)
			}
		})
	}
}

// TestNationalIDBackfillAudited asserts the dedicated national_id backfill path writes a
// field-level audit row (national_id is deliberately excluded from EmployeePatchReq).
func TestNationalIDBackfillAudited(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)

	createEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken,
		newEmployeePayload(tenant, "AUDTNBF1", "AUDTNBF1", "+85512388101"))
	if createEnv.Code != 0 {
		t.Fatalf("create: code=%d message=%s", createEnv.Code, createEnv.Message)
	}
	var emp struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, createEnv, &emp)
	blankNationalID(t, ctx, tenant.ID, emp.ID)

	patchEnv := testutil.Request(t, "PATCH", "/api/v1/workforce/employees/"+emp.ID+"/national-id", hrAdminToken,
		map[string]string{"national_id": "AUDTBKF1", "change_reason": "audit backfill check"})
	if patchEnv.Code != 0 {
		t.Fatalf("backfill: code=%d message=%s", patchEnv.Code, patchEnv.Message)
	}

	_, newVal, reason, found := latestAuditFieldRow(t, ctx, tenant.ID, emp.ID, "national_id")
	if !found {
		t.Fatal("expected national_id audit row after backfill")
	}
	// national_id is EncryptedFields — new_value is ciphertext at rest; only assert presence + reason.
	if newVal == "" {
		t.Error("expected non-empty encrypted new_value for national_id")
	}
	if reason != "audit backfill check" {
		t.Errorf("change_reason: want %q, got %q", "audit backfill check", reason)
	}
}

// TestFamilyMutationAudited covers the previously silent family CRUD path.
func TestFamilyMutationAudited(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)

	empEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken,
		newEmployeePayload(tenant, "AUDTFAM1", "AUDTFAM1", "+85512388201"))
	if empEnv.Code != 0 {
		t.Fatalf("create: code=%d message=%s", empEnv.Code, empEnv.Message)
	}
	var emp struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, empEnv, &emp)

	before := countAuditRows(t, ctx, tenant.ID, emp.ID, consts.AuditActionUpdate)

	createEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees/"+emp.ID+"/family", hrAdminToken, map[string]any{
		"family_type": "SPOUSE",
		"name":        "Audit Spouse",
	})
	if createEnv.Code != 0 {
		t.Fatalf("family create: code=%d message=%s", createEnv.Code, createEnv.Message)
	}
	var created struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, createEnv, &created)

	afterCreate := countAuditRows(t, ctx, tenant.ID, emp.ID, consts.AuditActionUpdate)
	if afterCreate != before+1 {
		t.Fatalf("family create: want 1 new UPDATE audit row, before=%d after=%d", before, afterCreate)
	}

	patchEnv := testutil.Request(t, "PATCH",
		fmt.Sprintf("/api/v1/workforce/employees/%s/family/%s", emp.ID, created.ID),
		hrAdminToken, map[string]any{"name": "Renamed Spouse"})
	if patchEnv.Code != 0 {
		t.Fatalf("family patch: code=%d message=%s", patchEnv.Code, patchEnv.Message)
	}
	_, newVal, _, found := latestAuditFieldRow(t, ctx, tenant.ID, emp.ID, "family.name")
	if !found {
		t.Fatal("expected family.name audit row after patch")
	}
	if newVal != "Renamed Spouse" {
		t.Errorf("family.name new_value: want %q, got %q", "Renamed Spouse", newVal)
	}

	delEnv := testutil.Request(t, "DELETE",
		fmt.Sprintf("/api/v1/workforce/employees/%s/family/%s", emp.ID, created.ID),
		hrAdminToken, nil)
	if delEnv.Code != 0 {
		t.Fatalf("family delete: code=%d message=%s", delEnv.Code, delEnv.Message)
	}
	afterDelete := countAuditRows(t, ctx, tenant.ID, emp.ID, consts.AuditActionUpdate)
	// create (record) + patch (field) + delete (record) = 3 new UPDATE rows over `before`
	if afterDelete < before+3 {
		t.Fatalf("family delete: expected at least 3 UPDATE audit rows since start, before=%d after=%d", before, afterDelete)
	}
}

func TestEmployeeAuditLogFilters(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)

	empEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken,
		newEmployeePayload(tenant, "AUDTFLT1", "AUDTFLT1", "+85512388301"))
	if empEnv.Code != 0 {
		t.Fatalf("create: code=%d message=%s", empEnv.Code, empEnv.Message)
	}
	var emp struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, empEnv, &emp)

	patchEnv := testutil.Request(t, "PATCH", "/api/v1/workforce/employees/"+emp.ID, hrAdminToken, map[string]any{
		"preferred_name": "FilterAudit",
		"change_reason":  "filter coverage",
	})
	if patchEnv.Code != 0 {
		t.Fatalf("patch: code=%d message=%s", patchEnv.Code, patchEnv.Message)
	}

	type listBody struct {
		Data []struct {
			Action    string `json:"action"`
			FieldName string `json:"field_name"`
		} `json:"data"`
	}

	createEnv := testutil.Request(t, "GET",
		"/api/v1/workforce/employees/"+emp.ID+"/audit-log?action=CREATE&page_size=100", hrAdminToken, nil)
	if createEnv.Code != 0 {
		t.Fatalf("list CREATE: code=%d message=%s", createEnv.Code, createEnv.Message)
	}
	var createBody listBody
	testutil.DecodeData(t, createEnv, &createBody)
	if len(createBody.Data) == 0 {
		t.Fatal("expected at least one CREATE audit row")
	}
	for _, row := range createBody.Data {
		if row.Action != consts.AuditActionCreate {
			t.Fatalf("action=CREATE filter leaked action %q", row.Action)
		}
	}

	updateEnv := testutil.Request(t, "GET",
		"/api/v1/workforce/employees/"+emp.ID+"/audit-log?action=UPDATE&page_size=100", hrAdminToken, nil)
	if updateEnv.Code != 0 {
		t.Fatalf("list UPDATE: code=%d message=%s", updateEnv.Code, updateEnv.Message)
	}
	var updateBody listBody
	testutil.DecodeData(t, updateEnv, &updateBody)
	foundPreferred := false
	for _, row := range updateBody.Data {
		if row.Action != consts.AuditActionUpdate {
			t.Fatalf("action=UPDATE filter leaked action %q", row.Action)
		}
		if row.FieldName == "preferred_name" {
			foundPreferred = true
		}
	}
	if !foundPreferred {
		t.Fatal("expected preferred_name UPDATE row in action=UPDATE filter")
	}

	today := time.Now().Format("2006-01-02")
	inRangeEnv := testutil.Request(t, "GET",
		"/api/v1/workforce/employees/"+emp.ID+"/audit-log?action=UPDATE&from_date="+today+"&to_date="+today+"&page_size=100",
		hrAdminToken, nil)
	if inRangeEnv.Code != 0 {
		t.Fatalf("list this-day UPDATE: code=%d message=%s", inRangeEnv.Code, inRangeEnv.Message)
	}
	var inRangeBody listBody
	testutil.DecodeData(t, inRangeEnv, &inRangeBody)
	if len(inRangeBody.Data) == 0 {
		t.Fatal("expected today's UPDATE rows when from_date=to_date=today (inclusive end of day)")
	}

	future := time.Now().AddDate(0, 0, 1).Format("2006-01-02")
	futureEnv := testutil.Request(t, "GET",
		"/api/v1/workforce/employees/"+emp.ID+"/audit-log?from_date="+future+"&page_size=100", hrAdminToken, nil)
	if futureEnv.Code != 0 {
		t.Fatalf("list future from_date: code=%d message=%s", futureEnv.Code, futureEnv.Message)
	}
	var futureBody listBody
	testutil.DecodeData(t, futureEnv, &futureBody)
	if len(futureBody.Data) != 0 {
		t.Fatalf("expected no rows with from_date in the future, got %d", len(futureBody.Data))
	}
}
