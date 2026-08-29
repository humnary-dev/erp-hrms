package workforce

import (
	"context"
	"fmt"
	"time"

	"github.com/gogf/gf/v2/frame/g"

	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

// ContractHistoryBackfillResult reports what BackfillEmployeeContractHistory did for one tenant,
// for hack/backfill-contract-history to log.
type ContractHistoryBackfillResult struct {
	TenantID   string
	Backfilled int
}

// BackfillEmployeeContractHistory populates tbl_employee_contract for employees who have none at
// all — see todos/MOD-01/Employee_Contract_History_Backfill_backend.md. employees.Create() never
// inserts a contract-history row (only explicit contract-management actions do: ContractCreate,
// ContractEvaluationMgmtDecision, ContractBatchRenew), so any employee created via the API and
// never subsequently touched by one of those ends up with zero history and a stale
// employees.employment_contract_id. This reconstructs the Probation -> FDC -> ... -> Permanent/UDC
// chain retroactively from each such employee's join_date, using the same decideNextContract
// decision core the live suggestion/renewal endpoints use — not a separate rule.
//
// Historical basic_salary on every synthesized row is the employee's current basic_wage_monthly
// (flat, not escalated) — there's no stored wage-escalation formula anywhere to derive a plausible
// historical curve from (the seed data's per-stage wage progression was hand-typed, not computed).
//
// Safe to re-run: only employees with zero existing tbl_employee_contract rows are touched, so an
// employee already backfilled (or already contract-managed normally) is never revisited.
func BackfillEmployeeContractHistory(ctx context.Context) ([]ContractHistoryBackfillResult, error) {
	tenantRows, err := g.DB().Model("tenants").Ctx(ctx).Where("is_active", true).Fields("id").All()
	if err != nil {
		return nil, fmt.Errorf("backfill contract history: list tenants: %w", err)
	}

	results := make([]ContractHistoryBackfillResult, 0, len(tenantRows))
	for _, row := range tenantRows {
		tenantID := row["id"].String()
		result := ContractHistoryBackfillResult{TenantID: tenantID}

		err := dbkit.TransactionAsRole(ctx, tenantID, func(ctx context.Context) error {
			// TransactionAsRole only sets the Postgres session var RLS checks — loadStageSetting
			// (and any other reqctx.TenantID(ctx) reader) needs the Go context value too, which a
			// background job like this one never gets from request middleware.
			ctx = reqctx.WithTenantID(ctx, tenantID)

			rows, err := dbkit.Model(ctx, "employees").
				Fields("id", "join_date", "basic_wage_monthly", "created_by").
				Where("is_archived", false).
				Where("employee_status != ?", "TERMINATED").
				Where("id NOT IN (SELECT DISTINCT employee_id FROM tbl_employee_contract)").
				All()
			if err != nil {
				return fmt.Errorf("find employees missing contract history: %w", err)
			}

			for _, r := range rows {
				employeeID := r["id"].String()
				joinDate, perr := time.Parse("2006-01-02", r["join_date"].String())
				if perr != nil {
					continue // no usable join_date to anchor a chain on
				}
				// Attribute every synthesized row (and the resulting employment_contract_id
				// correction) to whoever created the employee record — a valid users.id in this
				// tenant is guaranteed there, unlike reqctx.UserID(ctx) which is empty in this
				// unauthenticated background-job context.
				actorID := r["created_by"].String()
				basicSalary := r["basic_wage_monthly"].Float64()

				backfilled, err := ensureEmployeeContractHistoryIfMissing(ctx, tenantID, employeeID, actorID, joinDate, basicSalary)
				if err != nil {
					return fmt.Errorf("backfill contract history for employee %s: %w", employeeID, err)
				}
				if backfilled {
					result.Backfilled++
				}
			}
			return nil
		})
		if err != nil {
			return results, err
		}
		results = append(results, result)
	}
	return results, nil
}

// ensureEmployeeContractHistoryIfMissing synthesizes tbl_employee_contract rows for one employee
// when they have none — the same per-employee logic BackfillEmployeeContractHistory uses, also
// callable from Patch as a self-healing safety net (see
// todos/Employee_Edit_Backfill_Missing_Contract_History_backend.md). Skips employees who already
// have history, are archived, or are terminated. Returns true when a chain was inserted.
func ensureEmployeeContractHistoryIfMissing(
	ctx context.Context,
	tenantID, employeeID, actorID string,
	joinDate time.Time,
	basicSalary float64,
) (bool, error) {
	count, err := dbkit.Model(ctx, "tbl_employee_contract").Where("employee_id", employeeID).Count()
	if err != nil {
		return false, fmt.Errorf("count contract history: %w", err)
	}
	if count > 0 {
		return false, nil
	}

	emp, err := dbkit.Model(ctx, "employees").
		Fields("is_archived", "employee_status").
		Where("id", employeeID).
		One()
	if err != nil {
		return false, fmt.Errorf("load employee: %w", err)
	}
	if emp.IsEmpty() || emp["is_archived"].Bool() || emp["employee_status"].String() == "TERMINATED" {
		return false, nil
	}

	stage, err := loadStageSetting(ctx)
	if err != nil {
		return false, fmt.Errorf("load stage setting: %w", err)
	}

	lastTypeID, err := generateContractChain(ctx, tenantID, employeeID, joinDate, basicSalary, actorID, stage)
	if err != nil {
		return false, err
	}

	if _, err := dbkit.Model(ctx, "employees").Where("id", employeeID).Data(g.Map{
		"employment_contract_id": lastTypeID,
		"updated_by":             actorID,
	}).Update(); err != nil {
		return false, fmt.Errorf("update employment_contract_id: %w", err)
	}
	return true, nil
}

// generateContractChain walks join_date forward to today, calling decideNextContract once per
// stage to decide the next contract type/duration, inserting one tbl_employee_contract row per
// completed stage (status RENEWED) and a final row for the employee's present stage (status
// ACTIVE; contract_to/duration left NULL when decision.DurationMonths == 0, i.e. open-ended
// Permanent/UDC). Returns the contract type ID of that final row, for the caller to write back
// onto employees.employment_contract_id.
func generateContractChain(
	ctx context.Context,
	tenantID, employeeID string,
	joinDate time.Time,
	basicSalary float64,
	actorID string,
	stage StageSetting,
) (string, error) {
	var current *contractTypeInfo
	cumulativeMonths := 0
	stageFrom := joinDate
	today := time.Now()

	for {
		decision := decideNextContract(stage, cumulativeMonths, current)
		if decision.ContractTypeID == "" {
			return "", fmt.Errorf("no contract type resolved — probation/fdc/permanent contract types are not configured for this tenant")
		}

		openEnded := decision.DurationMonths == 0
		var stageTo time.Time
		if !openEnded {
			stageTo = stageFrom.AddDate(0, decision.DurationMonths, 0).AddDate(0, 0, -1)
		}
		isCurrentStage := openEnded || !stageTo.Before(today)

		status := "ACTIVE"
		var contractTo, duration any
		if !openEnded {
			duration = decision.DurationMonths
			contractTo = stageTo.Format("2006-01-02")
			if !isCurrentStage {
				status = "RENEWED"
			}
		}

		if _, err := dbkit.Model(ctx, "tbl_employee_contract").Data(g.Map{
			"tenant_id":              tenantID,
			"employee_id":            employeeID,
			"employment_contract_id": decision.ContractTypeID,
			"contract_from":          stageFrom.Format("2006-01-02"),
			"contract_to":            contractTo,
			"duration":               duration,
			"status":                 status,
			"basic_salary":           basicSalary,
			"created_by":             actorID,
			"updated_by":             actorID,
		}).Insert(); err != nil {
			return "", fmt.Errorf("insert contract row: %w", err)
		}

		if isCurrentStage {
			return decision.ContractTypeID, nil
		}

		typeRow, err := dbkit.Model(ctx, "tbl_employment_contract").Where("id", decision.ContractTypeID).One()
		if err != nil {
			return "", fmt.Errorf("load contract type %s: %w", decision.ContractTypeID, err)
		}
		current = &contractTypeInfo{
			ID:                       decision.ContractTypeID,
			Name:                     typeRow["name"].String(),
			NextEmploymentContractID: typeRow["next_employment_contract_id"].String(),
			DefaultDurationMonths:    typeRow["default_duration_months"].Int(),
		}
		cumulativeMonths += decision.DurationMonths
		stageFrom = stageTo.AddDate(0, 0, 1)
	}
}
