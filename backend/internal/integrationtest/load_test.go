package integrationtest

import (
	"encoding/json"
	"fmt"
	"sync"
	"testing"

	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/testutil"
)

// TestLoad_ConcurrentHiresOnOneLine is §9's "Load/race test: concurrent hires on one production
// line (counter contention)" — through the real HTTP Create endpoint this time (empcode_race_test.go
// already covers the lower-level Generate race directly), under PREFIX_LINE_SCOPED_NUMBER so every
// goroutine contends on the exact same employee_code_counters row. Fires requests via
// testutil.TryRequest (not Request/DecodeData) since those run inside spawned goroutines — Go's
// testing package requires t.Fatal to run only on the test's own goroutine.
func TestLoad_ConcurrentHiresOnOneLine(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)
	_, sysAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleSystemAdmin)
	lineID := seedProductionLine(t, ctx, tenant, "LDL", "Load Test Line")

	cfgEnv := testutil.Request(t, "PUT", "/api/v1/workforce/settings/employee-code-config", sysAdminToken, map[string]any{
		"scheme":                        "PREFIX_LINE_SCOPED_NUMBER",
		"number_digit_length":           4,
		"separator":                     "-",
		"transfer_line_change_emp_code": true,
	})
	if cfgEnv.Code != 0 {
		t.Fatalf("set employee code config: code=%d message=%s", cfgEnv.Code, cfgEnv.Message)
	}

	const n = 25
	var (
		wg       sync.WaitGroup
		mu       sync.Mutex
		empCodes []string
		errs     []string
	)
	for i := 0; i < n; i++ {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			payload := newEmployeePayload(tenant, fmt.Sprintf("LD%04d", i), fmt.Sprintf("LOADID%02d", i), fmt.Sprintf("+8551241%04d", i))
			payload["line_id"] = lineID
			env, err := testutil.TryRequest("POST", "/api/v1/workforce/employees", hrAdminToken, payload)

			mu.Lock()
			defer mu.Unlock()
			if err != nil {
				errs = append(errs, fmt.Sprintf("goroutine %d: %v", i, err))
				return
			}
			if env.Code != 0 {
				errs = append(errs, fmt.Sprintf("goroutine %d: code=%d message=%s", i, env.Code, env.Message))
				return
			}
			var res struct {
				EmpCode string `json:"emp_code"`
			}
			if err := json.Unmarshal(env.Data, &res); err != nil {
				errs = append(errs, fmt.Sprintf("goroutine %d: decode response: %v", i, err))
				return
			}
			empCodes = append(empCodes, res.EmpCode)
		}(i)
	}
	wg.Wait()

	for _, e := range errs {
		t.Error(e)
	}
	if len(empCodes) != n {
		t.Fatalf("expected %d successful hires, got %d (errors: %d)", n, len(empCodes), len(errs))
	}
	seen := make(map[string]bool, n)
	for _, code := range empCodes {
		if seen[code] {
			t.Errorf("duplicate emp_code %q issued under concurrent hire load", code)
		}
		seen[code] = true
	}
}

// TestLoad_ConcurrentPatchAuditCorrectness is §9's "concurrent PATCHes to the same employee (audit
// log correctness under contention)": M goroutines each PATCH a distinct field on the same employee
// row simultaneously. Every write should land (last-writer-wins is fine when fields don't overlap)
// and every write should produce exactly one accurate audit_log row — no lost or duplicated audit
// entries under contention.
func TestLoad_ConcurrentPatchAuditCorrectness(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)

	empEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken,
		newEmployeePayload(tenant, "LOADPT01", "LOADPT01", "+85512420001"))
	if empEnv.Code != 0 {
		t.Fatalf("create employee: code=%d message=%s", empEnv.Code, empEnv.Message)
	}
	var emp struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, empEnv, &emp)

	type fieldWrite struct {
		field string
		value string
	}
	writes := []fieldWrite{
		{"city", "ConcurrentCity"},
		{"state", "ConcurrentState"},
		{"postal_code", "CP-99999"},
		{"address_line1", "123 Contention Ave"},
		{"address_line2", "Suite Race"},
		{"preferred_name", "Racey"},
	}

	before := countAuditRows(t, ctx, tenant.ID, emp.ID, consts.AuditActionUpdate)

	var wg sync.WaitGroup
	errs := make([]string, len(writes))
	for i, w := range writes {
		wg.Add(1)
		go func(i int, w fieldWrite) {
			defer wg.Done()
			env, err := testutil.TryRequest("PATCH", "/api/v1/workforce/employees/"+emp.ID, hrAdminToken, map[string]any{
				w.field:         w.value,
				"change_reason": "concurrent load test",
			})
			if err != nil {
				errs[i] = fmt.Sprintf("field %s: %v", w.field, err)
				return
			}
			if env.Code != 0 {
				errs[i] = fmt.Sprintf("field %s: code=%d message=%s", w.field, env.Code, env.Message)
			}
		}(i, w)
	}
	wg.Wait()

	for _, e := range errs {
		if e != "" {
			t.Error(e)
		}
	}

	getEnv := testutil.Request(t, "GET", "/api/v1/workforce/employees/"+emp.ID, hrAdminToken, nil)
	if getEnv.Code != 0 {
		t.Fatalf("get employee: code=%d message=%s", getEnv.Code, getEnv.Message)
	}
	var detail struct {
		City          string `json:"city"`
		State         string `json:"state"`
		PostalCode    string `json:"postal_code"`
		AddressLine1  string `json:"address_line1"`
		AddressLine2  string `json:"address_line2"`
		PreferredName string `json:"preferred_name"`
	}
	testutil.DecodeData(t, getEnv, &detail)

	got := map[string]string{
		"city": detail.City, "state": detail.State, "postal_code": detail.PostalCode,
		"address_line1": detail.AddressLine1, "address_line2": detail.AddressLine2, "preferred_name": detail.PreferredName,
	}
	for _, w := range writes {
		if got[w.field] != w.value {
			t.Errorf("field %s: want %q, got %q — a concurrent write was lost", w.field, w.value, got[w.field])
		}
	}

	after := countAuditRows(t, ctx, tenant.ID, emp.ID, consts.AuditActionUpdate)
	if after != before+len(writes) {
		t.Errorf("expected %d new UPDATE audit rows (one per concurrent PATCH), before=%d after=%d", len(writes), before, after)
	}
}
