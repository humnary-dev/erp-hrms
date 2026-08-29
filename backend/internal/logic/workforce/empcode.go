// Package workforce holds MOD-01's Phase 3 domain services — the business-rule logic from §5,
// each independently callable rather than buried in HTTP handlers (Phase 4 controllers, once
// built, are thin adapters onto these same functions). Every exported function here assumes it's
// called from inside an already-open dbkit.Transaction (almost always the caller that's also
// inserting/updating the employees row this logic is about) — none of these open their own
// top-level transaction, so a caller composing several of them (e.g. create employee -> generate
// code -> publish event) gets one atomic commit for the whole operation.
package workforce

import (
	"fmt"

	"context"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"

	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

// Employee code schemes (§5.1, §3.2). PREFIX_LINE_GLOBAL_NUMBER is deliberately absent — dropped
// per docs/DECISIONS.md §4.
const (
	SchemeNumberOnly             = "NUMBER_ONLY"
	SchemePrefixGlobalNumber     = "PREFIX_GLOBAL_NUMBER"
	SchemePrefixLineScopedNumber = "PREFIX_LINE_SCOPED_NUMBER"
)

const (
	CodeChangeReasonInitialAssign     = "INITIAL_ASSIGN"
	CodeChangeReasonLineTransferRegen = "LINE_TRANSFER_REGEN"
)

type employeeCodeConfig struct {
	TenantID                  string `json:"tenant_id"`
	Scheme                    string `json:"scheme"`
	StaticPrefix              string `json:"static_prefix"`
	NumberDigitLength         int    `json:"number_digit_length"`
	Separator                 string `json:"separator"`
	TransferLineChangeEmpCode bool   `json:"transfer_line_change_emp_code"`
}

func loadEmployeeCodeConfig(ctx context.Context) (employeeCodeConfig, error) {
	tenantID := reqctx.TenantID(ctx)
	cfg := employeeCodeConfig{
		TenantID: tenantID, Scheme: SchemePrefixGlobalNumber, StaticPrefix: "EMP",
		NumberDigitLength: 5, Separator: "-", TransferLineChangeEmpCode: true,
	}
	record, err := dbkit.Model(ctx, "employee_code_config").Where("tenant_id", tenantID).One()
	if err != nil {
		return cfg, fmt.Errorf("empcode: load config: %w", err)
	}
	if record.IsEmpty() {
		return cfg, nil // tenant hasn't customized it yet — the defaults above match the DDL's own defaults
	}
	if err := record.Struct(&cfg); err != nil {
		return cfg, fmt.Errorf("empcode: decode config: %w", err)
	}
	return cfg, nil
}

// GeneratedCode is the result of Generate: what to write into employees.emp_code/emp_code_seq_no
// and employee_code_history.emp_code.
type GeneratedCode struct {
	EmpCode string
	SeqNo   int
}

// Generate produces the next employee code for lineID (required — and only meaningful — under
// PREFIX_LINE_SCOPED_NUMBER) under the calling tenant's active scheme. Race-safety comes from
// locking the relevant employee_code_counters row (SELECT ... FOR UPDATE) inside the caller's
// transaction before computing next_seq_no: two concurrent Generate calls for the same tenant (or
// same line, under the line-scoped scheme) serialize on that row lock, so neither can observe a
// stale last_seq_no and produce a duplicate.
func Generate(ctx context.Context, lineID string) (GeneratedCode, error) {
	cfg, err := loadEmployeeCodeConfig(ctx)
	if err != nil {
		return GeneratedCode{}, err
	}

	var (
		counterLineID any
		linePrefix    string
	)
	if cfg.Scheme == SchemePrefixLineScopedNumber {
		if lineID == "" {
			return GeneratedCode{}, fmt.Errorf("empcode: scheme %s requires a line_id", cfg.Scheme)
		}
		counterLineID = lineID
		linePrefix, err = lookupLineCode(ctx, lineID)
		if err != nil {
			return GeneratedCode{}, err
		}
	}

	seqNo, err := incrementCounter(ctx, cfg.TenantID, counterLineID)
	if err != nil {
		return GeneratedCode{}, err
	}

	return GeneratedCode{EmpCode: formatCode(cfg, linePrefix, seqNo), SeqNo: seqNo}, nil
}

// PeekNext returns what Generate would produce right now, without incrementing the counter — a
// non-authoritative preview for UI display only. Deliberately reads the same
// employee_code_counters row Generate locks, but with a plain SELECT (no FOR UPDATE, no upsert),
// so it never blocks a concurrent real Generate and never itself consumes a sequence number. The
// actual code assigned at Create time can differ from this preview if another employee is created
// (or the counter otherwise advances) in between — callers must not treat this as reserved.
func PeekNext(ctx context.Context, lineID string) (string, error) {
	cfg, err := loadEmployeeCodeConfig(ctx)
	if err != nil {
		return "", err
	}

	var (
		counterLineID any
		linePrefix    string
	)
	if cfg.Scheme == SchemePrefixLineScopedNumber {
		if lineID == "" {
			return "", fmt.Errorf("empcode: scheme %s requires a line_id", cfg.Scheme)
		}
		counterLineID = lineID
		linePrefix, err = lookupLineCode(ctx, lineID)
		if err != nil {
			return "", err
		}
	}

	model := dbkit.Model(ctx, "employee_code_counters").Where("tenant_id", cfg.TenantID)
	if counterLineID == nil {
		model = model.Where("line_id IS NULL")
	} else {
		model = model.Where("line_id", counterLineID)
	}
	lastSeqNo, err := model.Value("last_seq_no")
	if err != nil {
		return "", fmt.Errorf("empcode: peek counter: %w", err)
	}

	return formatCode(cfg, linePrefix, lastSeqNo.Int()+1), nil
}

func lookupLineCode(ctx context.Context, lineID string) (string, error) {
	v, err := dbkit.Model(ctx, "production_lines").Where("id", lineID).Value("code")
	if err != nil {
		return "", fmt.Errorf("empcode: look up line code for %s: %w", lineID, err)
	}
	if v.IsEmpty() {
		return "", fmt.Errorf("empcode: no production_lines row for id %s", lineID)
	}
	return v.String(), nil
}

// incrementCounter is a single atomic upsert rather than "SELECT ... FOR UPDATE, then branch on
// empty vs. existing": a two-step lock-then-insert has a real race on a counter row's *first ever*
// increment — LockUpdate().One() finds nothing to lock (there's no row yet), so two concurrent
// first callers for the same tenant/line both take the "insert" branch and one loses to the other's
// UNIQUE index (idx_codecounter_tenant_global / idx_codecounter_tenant_line) instead of retrying,
// surfacing as a spurious error under concurrent creation (caught by
// TestGenerateConcurrentRace, empcode_race_test.go). ON CONFLICT ... DO UPDATE folds "create the row
// if it doesn't exist" and "lock and increment if it does" into one statement Postgres itself
// serializes, so there's no window between "check" and "act" for two callers to race into.
func incrementCounter(ctx context.Context, tenantID string, lineID any) (int, error) {
	var (
		sql  string
		args []any
	)
	if lineID == nil {
		sql = `INSERT INTO employee_code_counters (tenant_id, line_id, last_seq_no)
			VALUES (?, NULL, 1)
			ON CONFLICT (tenant_id) WHERE line_id IS NULL
			DO UPDATE SET last_seq_no = employee_code_counters.last_seq_no + 1, updated_at = now()
			RETURNING last_seq_no`
		args = []any{tenantID}
	} else {
		sql = `INSERT INTO employee_code_counters (tenant_id, line_id, last_seq_no)
			VALUES (?, ?, 1)
			ON CONFLICT (tenant_id, line_id) WHERE line_id IS NOT NULL
			DO UPDATE SET last_seq_no = employee_code_counters.last_seq_no + 1, updated_at = now()
			RETURNING last_seq_no`
		args = []any{tenantID, lineID}
	}

	value, err := g.DB().GetValue(ctx, sql, args...)
	if err != nil {
		return 0, fmt.Errorf("empcode: upsert counter: %w", err)
	}
	return value.Int(), nil
}

func formatCode(cfg employeeCodeConfig, linePrefix string, seqNo int) string {
	numStr := fmt.Sprintf("%0*d", cfg.NumberDigitLength, seqNo)
	switch cfg.Scheme {
	case SchemeNumberOnly:
		return numStr
	case SchemePrefixLineScopedNumber:
		return linePrefix + cfg.Separator + numStr
	case SchemePrefixGlobalNumber:
		fallthrough
	default:
		return cfg.StaticPrefix + cfg.Separator + numStr
	}
}

// writeCodeHistory records one employee_code_history row. Callers that are opening a new "current"
// code (as opposed to closing an old one) are responsible for having already closed the previous
// current row — see the unique partial index on employee_code_history(employee_id) WHERE valid_to
// IS NULL, which enforces at most one current row per employee at the DB level too.
func writeCodeHistory(ctx context.Context, employeeID, empCode, lineID, changeReason string) error {
	data := g.Map{
		"employee_id":   employeeID,
		"emp_code":      empCode,
		"change_reason": changeReason,
		"tenant_id":     reqctx.TenantID(ctx),
	}
	if lineID != "" {
		data["line_id"] = lineID
	}
	_, err := dbkit.Model(ctx, "employee_code_history").Data(data).Insert()
	if err != nil {
		return fmt.Errorf("empcode: insert history row: %w", err)
	}
	return nil
}

// RecordInitialCodeHistory writes the employee_code_history row for a code Generate already
// produced. Split out from what used to be a single AssignInitialCode(employeeID, lineID) —
// employees.emp_code/emp_code_seq_no are NOT NULL, so the caller must call Generate *before*
// inserting the employees row (to have a code to put in that INSERT) and only call this afterward
// (employee_code_history.employee_id is itself NOT NULL REFERENCES employees(id), so this can't run
// until that row exists either) — there's no valid ordering where a single combined
// generate-and-record call could sit entirely before or entirely after the employees INSERT, which
// is what the old doc comment here incorrectly claimed.
func RecordInitialCodeHistory(ctx context.Context, employeeID string, gen GeneratedCode, lineID string) error {
	return writeCodeHistory(ctx, employeeID, gen.EmpCode, lineID, CodeChangeReasonInitialAssign)
}

// closeCurrentHistory ends the current (valid_to IS NULL) employee_code_history row for employeeID.
func closeCurrentHistory(ctx context.Context, employeeID string) error {
	_, err := dbkit.Model(ctx, "employee_code_history").
		Where("employee_id", employeeID).
		WhereNull("valid_to").
		Data(g.Map{"valid_to": gdb.Raw("now()")}).
		Update()
	if err != nil {
		return fmt.Errorf("empcode: close current history row: %w", err)
	}
	return nil
}
