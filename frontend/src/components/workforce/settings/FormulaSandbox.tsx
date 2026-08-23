"use client";

import React, { useState } from "react";
import { Play, CheckCircle2, XCircle, Code } from "lucide-react";
import NumericInput from "@/components/ui/NumericInput";

interface TestCase {
  id: string;
  context: string;
  baseValue: number;
  expected: number;
  actual?: number;
  passed?: boolean;
}

interface FormulaSandboxProps {
  formula: string;
  onFormulaChange: (formula: string) => void;
  onValidationSuccess?: () => void;
  /** Fired whenever a prior passing run is invalidated by an edit, so a Save gate can re-lock. */
  onValidationReset?: () => void;
  /** Reports the current test matrix up to the parent so it can be sent as `formula_test_cases` in
   *  the real POST /payment-settings body (backend/api/v1/workforce/position_compensation.go's
   *  FormulaTestCaseDTO — {context: map[string]any, base_value, expected}). */
  onTestCasesChange?: (cases: { context: Record<string, unknown>; baseValue: number; expected: number }[]) => void;
}

export default function FormulaSandbox({ formula, onFormulaChange, onValidationSuccess, onValidationReset, onTestCasesChange }: FormulaSandboxProps) {
  const [testCases, setTestCases] = useState<TestCase[]>([
    { id: "1", context: "Standard Shift 1", baseValue: 10000000, expected: 800000 },
    { id: "2", context: "Senior Worker Grade 3", baseValue: 15000000, expected: 1200000 },
    { id: "3", context: "Probationary Grade 1", baseValue: 6000000, expected: 480000 },
  ]);

  const [hasRun, setHasRun] = useState(false);

  const invalidate = () => {
    setHasRun(false);
    onValidationReset?.();
  };

  React.useEffect(() => {
    onTestCasesChange?.(testCases.map((tc) => ({ context: { label: tc.context }, baseValue: tc.baseValue, expected: tc.expected })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [testCases]);

  const runTests = () => {
    // Client-side pre-check only, same eval-based approximation as before — the real gate is
    // server-side (ValidateFormulaEdit in formula.go), which re-runs formula_test_cases itself and
    // only bumps formula_version on a passing run. This local run exists purely so the Save button
    // doesn't unlock on an obviously-broken formula before a round trip.
    const updated = testCases.map((tc) => {
      let actual = 0;
      try {
        const expr = formula.replace(/BASIC_WAGE/g, tc.baseValue.toString());
        // eslint-disable-next-line no-eval
        actual = Math.round(eval(expr));
      } catch {
        actual = 0;
      }
      const passed = Math.abs(actual - tc.expected) < 2;
      return { ...tc, actual, passed };
    });
    setTestCases(updated);
    setHasRun(true);
    if (updated.every((tc) => tc.passed)) {
      onValidationSuccess?.();
    }
  };

  const addTestCase = () => {
    setTestCases([
      ...testCases,
      { id: Date.now().toString(), context: `Test Case ${testCases.length + 1}`, baseValue: 10000000, expected: 800000 },
    ]);
    invalidate();
  };

  const allPassed = hasRun && testCases.every((tc) => tc.passed);

  return (
    <div className="space-y-4 border border-slate-700/50 rounded-lg p-4 bg-slate-950/60">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-semibold text-slate-200 uppercase tracking-wider flex items-center gap-2">
          <Code className="w-4 h-4 text-blue-400" />
          <span>Formula Editor & Execution Sandbox</span>
        </h4>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={runTests}
            className="flex items-center gap-1.5 px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-semibold transition-colors"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run Tests</span>
          </button>
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-mono text-slate-400 mb-1">Formula Expression</label>
        <textarea
          value={formula}
          onChange={(e) => {
            onFormulaChange(e.target.value);
            invalidate();
          }}
          rows={2}
          className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-xs font-mono text-emerald-400 focus:outline-none focus:border-emerald-500"
          placeholder="e.g. BASIC_WAGE * 0.08"
        />
        <p className="text-[10px] text-slate-500 mt-1 font-mono">Available variables: BASIC_WAGE, OVERTIME_HOURS, GRADE_MULTIPLIER</p>
      </div>

      {/* Test Cases Table */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-semibold text-slate-300">Test Matrix</p>
          <button
            type="button"
            onClick={addTestCase}
            className="text-[10px] text-blue-400 hover:underline"
          >
            + Add Test Case
          </button>
        </div>

        <div className="border border-slate-800 rounded overflow-hidden">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-900 text-slate-400 border-b border-slate-800 text-[10px]">
              <tr>
                <th className="p-2">Context</th>
                <th className="p-2">Base Value</th>
                <th className="p-2">Expected</th>
                <th className="p-2">Actual</th>
                <th className="p-2 text-center">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {testCases.map((tc, idx) => (
                <tr key={tc.id} className="hover:bg-slate-900/40">
                  <td className="p-2 text-slate-300">{tc.context}</td>
                  <td className="p-2">
                    <NumericInput
                      value={tc.baseValue}
                      onChange={(val) => {
                        setTestCases((prev) => prev.map((t, i) => (i === idx ? { ...t, baseValue: val } : t)));
                        invalidate();
                      }}
                      className="w-24 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs text-slate-200"
                    />
                  </td>
                  <td className="p-2">
                    <NumericInput
                      value={tc.expected}
                      onChange={(val) => {
                        setTestCases((prev) => prev.map((t, i) => (i === idx ? { ...t, expected: val } : t)));
                        invalidate();
                      }}
                      className="w-24 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs text-slate-200"
                    />
                  </td>
                  <td className="p-2 text-slate-300">{tc.actual !== undefined ? tc.actual.toLocaleString() : "—"}</td>
                  <td className="p-2 text-center">
                    {hasRun ? (
                      tc.passed ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400 text-[10px]">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Pass
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-400 text-[10px]">
                          <XCircle className="w-3.5 h-3.5" /> Fail
                        </span>
                      )
                    ) : (
                      <span className="text-slate-500 text-[10px]">Ready</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {hasRun && (
        <div className={`p-2 rounded text-xs flex items-center justify-between ${allPassed ? "bg-emerald-950/60 border border-emerald-800/60 text-emerald-300" : "bg-rose-950/60 border border-rose-800/60 text-rose-300"}`}>
          <span>{allPassed ? "All formula test cases passed successfully! Ready to save." : "Validation failed — adjust formula or expected outputs to pass all test cases."}</span>
        </div>
      )}
    </div>
  );
}
