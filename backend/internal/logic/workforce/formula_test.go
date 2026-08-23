package workforce

import (
	"strings"
	"testing"
	"time"
)

func TestRunFormula_BasicArithmetic(t *testing.T) {
	got, err := RunFormula("(context, baseValue) => baseValue * context.rate", map[string]any{"rate": 1.5}, 100)
	if err != nil {
		t.Fatalf("RunFormula: %v", err)
	}
	if got != 150 {
		t.Fatalf("got %v, want 150", got)
	}
}

func TestRunFormula_NotAFunction(t *testing.T) {
	if _, err := RunFormula("42", nil, 0); err == nil {
		t.Fatal("expected error for a non-function formula")
	}
}

func TestRunFormula_DateStripped(t *testing.T) {
	_, err := RunFormula("(context, baseValue) => Date.now()", nil, 0)
	if err == nil {
		t.Fatal("expected error: Date should not be exposed to the formula sandbox")
	}
}

func TestRunFormula_MathRandomStripped(t *testing.T) {
	_, err := RunFormula("(context, baseValue) => Math.random()", nil, 0)
	if err == nil {
		t.Fatal("expected error: Math.random should not be exposed to the formula sandbox")
	}
}

func TestRunFormula_InfiniteLoopTimesOut(t *testing.T) {
	start := time.Now()
	_, err := RunFormula("(context, baseValue) => { while(true) {} }", nil, 0)
	elapsed := time.Since(start)

	if err == nil {
		t.Fatal("expected a timeout error for an infinite loop")
	}
	if elapsed > FormulaSandboxTimeout+2*time.Second {
		t.Fatalf("took %v to time out, want close to %v", elapsed, FormulaSandboxTimeout)
	}
}

func TestValidateFormulaEdit_ApproverMustDiffer(t *testing.T) {
	cases := []FormulaTestCase{{Context: nil, BaseValue: 10, Expected: 20}}
	err := ValidateFormulaEdit("(c,b) => b*2", cases, "user-1", "user-1")
	if err == nil || !strings.Contains(err.Error(), "approver") {
		t.Fatalf("expected approver-must-differ error, got %v", err)
	}
}

func TestValidateFormulaEdit_TestCaseMismatch(t *testing.T) {
	cases := []FormulaTestCase{{Context: nil, BaseValue: 10, Expected: 999}}
	err := ValidateFormulaEdit("(c,b) => b*2", cases, "user-1", "user-2")
	if err == nil {
		t.Fatal("expected a test-case mismatch error")
	}
}

func TestValidateFormulaEdit_RequiresAtLeastOneTestCase(t *testing.T) {
	err := ValidateFormulaEdit("(c,b) => b*2", nil, "user-1", "user-2")
	if err == nil || !strings.Contains(err.Error(), "test_cases") {
		t.Fatalf("expected a missing-test-case error, got %v", err)
	}
}
