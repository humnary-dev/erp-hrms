package workforce

import (
	"context"
	"encoding/json"
	"fmt"
	"math"
	"time"

	"github.com/dop251/goja"
	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"

	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

// FormulaSandboxTimeout bounds how long a single formula evaluation may run. A tenant-authored
// formula is untrusted input — this exists specifically to stop an accidental (or malicious)
// infinite loop from hanging the goroutine that's validating it.
const FormulaSandboxTimeout = 2 * time.Second

// formulaValueTolerance absorbs floating-point rounding noise when comparing a test case's actual
// result against its expected value — payroll formulas work in currency amounts, so anything past
// a cent is noise, not a real mismatch.
const formulaValueTolerance = 0.005

// FormulaTestCase is one row of tbl_payment_setting.formula_test_cases (§3.4/§5.3): given this
// context and base value, the formula must produce this amount.
type FormulaTestCase struct {
	Context   map[string]any `json:"context"`
	BaseValue float64        `json:"base_value"`
	Expected  float64        `json:"expected"`
}

// RunFormula evaluates formula — expected shape "(context, baseValue) => amount" per §3.4's DDL
// comment — against one (context, baseValue) pair, inside a goja VM that never gets fs/network
// bindings (goja simply doesn't provide any unless a caller explicitly registers them, so not
// registering any is the entire sandbox boundary) and has Date/Math.random stripped so the same
// test case always produces the same result — a formula whose output depends on wall-clock time or
// randomness could pass its own test suite and then diverge in production, which is exactly what
// the test-case gate is supposed to catch.
func RunFormula(formula string, testContext map[string]any, baseValue float64) (float64, error) {
	vm := goja.New()
	vm.GlobalObject().Delete("Date")
	if mathObj, ok := vm.GlobalObject().Get("Math").(*goja.Object); ok {
		_ = mathObj.Set("random", func() goja.Value {
			panic(vm.ToValue("Math.random is disabled in the formula sandbox"))
		})
	}

	timer := time.AfterFunc(FormulaSandboxTimeout, func() {
		vm.Interrupt("formula execution timed out")
	})
	defer timer.Stop()

	value, err := vm.RunString("(" + formula + ")")
	if err != nil {
		return 0, fmt.Errorf("compile formula: %w", err)
	}
	fn, ok := goja.AssertFunction(value)
	if !ok {
		return 0, fmt.Errorf("formula must evaluate to a function: (context, baseValue) => amount")
	}

	result, err := fn(goja.Undefined(), vm.ToValue(testContext), vm.ToValue(baseValue))
	if err != nil {
		return 0, fmt.Errorf("execute formula: %w", err)
	}
	return result.ToFloat(), nil
}

// ValidateFormulaEdit is the "formula edit gate" (§3.4 note, §5.3): every row in testCases must
// pass before a formula write is accepted, and approvedBy must differ from the actor making the
// edit. It does not persist anything — UpdateFormula (below) is what actually writes the row once
// this gate passes.
func ValidateFormulaEdit(formula string, testCases []FormulaTestCase, updatedBy, approvedBy string) error {
	if err := ValidateApprover(updatedBy, approvedBy); err != nil {
		return fmt.Errorf("formula: %w", err)
	}
	if len(testCases) == 0 {
		return fmt.Errorf("formula: at least one formula_test_cases entry is required")
	}
	for i, tc := range testCases {
		got, err := RunFormula(formula, tc.Context, tc.BaseValue)
		if err != nil {
			return fmt.Errorf("formula: test case %d failed to execute: %w", i, err)
		}
		if math.Abs(got-tc.Expected) > formulaValueTolerance {
			return fmt.Errorf("formula: test case %d expected %.2f, got %.2f", i, tc.Expected, got)
		}
	}
	return nil
}

// UpdateFormula runs ValidateFormulaEdit and, only if every test case passes, writes the new
// formula/test cases and bumps formula_version — a write that fails validation never touches the
// row, and formula_version therefore only ever increases on a version that's actually been proven
// against its own test suite.
func UpdateFormula(ctx context.Context, paymentSettingID, formula string, testCases []FormulaTestCase, approvedBy string) error {
	updatedBy := reqctx.UserID(ctx)
	if err := ValidateFormulaEdit(formula, testCases, updatedBy, approvedBy); err != nil {
		return err
	}

	current, err := dbkit.Model(ctx, "tbl_payment_setting").Where("id", paymentSettingID).One()
	if err != nil {
		return fmt.Errorf("formula: load tbl_payment_setting %s: %w", paymentSettingID, err)
	}
	if current.IsEmpty() {
		return fmt.Errorf("formula: no tbl_payment_setting row %s", paymentSettingID)
	}

	testCasesJSON, err := json.Marshal(testCases)
	if err != nil {
		return fmt.Errorf("formula: marshal test cases: %w", err)
	}

	_, err = dbkit.Model(ctx, "tbl_payment_setting").
		Where("id", paymentSettingID).
		Data(g.Map{
			"formula":             formula,
			"formula_test_cases":  string(testCasesJSON),
			"formula_version":     current["formula_version"].Int() + 1,
			"formula_approved_by": approvedBy,
			"formula_approved_at": gdb.Raw("now()"),
			"updated_by":          updatedBy,
			"updated_at":          gdb.Raw("now()"),
		}).
		Update()
	if err != nil {
		return fmt.Errorf("formula: update tbl_payment_setting: %w", err)
	}
	// No employee_audit_log entry here: this row is a tenant-wide catalog entry, not tied to any
	// one employees.id, and employee_audit_log.employee_id is NOT NULL — there's no audit table in
	// this module's schema for catalog-level (as opposed to per-employee) changes.
	return nil
}
