package workforce

import (
	"bytes"
	"context"
	"fmt"
	"html"
	"io"
	"time"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/audit"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/utility/mailmerge"
	"github.com/factoryhrms/hrms-backend/utility/pdfconvert"
	"github.com/factoryhrms/hrms-backend/utility/storage"
	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"
)

func (s *positionCompensationService) ContractNextSuggestion(ctx context.Context, req *v1.ContractNextSuggestionReq) (*v1.ContractNextSuggestionRes, error) {
	return SuggestNextContract(ctx, req.ID)
}

func (s *positionCompensationService) ContractExpiringList(ctx context.Context, req *v1.ContractExpiringListReq) (*v1.ContractExpiringListRes, error) {
	withinDays := req.WithinDays
	if withinDays <= 0 {
		withinDays = loadContractExpiryAlertDays(ctx)
	}
	targetDate := time.Now().AddDate(0, 0, withinDays).Format("2006-01-02")
	todayStr := time.Now().Format("2006-01-02")

	m := dbkit.Model(ctx, "tbl_employee_contract c").
		LeftJoin("employees e", "e.id = c.employee_id").
		LeftJoin("tbl_employment_contract tc", "tc.id = c.employment_contract_id").
		LeftJoin("plants pl", "pl.id = e.plant_id").
		LeftJoin("departments d", "d.id = e.department_id").
		LeftJoin("production_lines l", "l.id = e.line_id").
		LeftJoin("tbl_position p", "p.id = e.position_id").
		Where("c.status", "ACTIVE").
		WhereNotNull("c.contract_to").
		Where("c.contract_to <= ?", targetDate).
		Where("e.is_archived", false)

	if req.PlantID != "" {
		m = m.Where("e.plant_id", req.PlantID)
	}
	if req.DepartmentID != "" {
		m = m.Where("e.department_id", req.DepartmentID)
	}
	if req.ContractTypeCode != "" {
		m = m.Where("tc.code", req.ContractTypeCode)
	}

	rows, err := m.Fields(
		"e.id AS employee_id",
		"e.emp_code",
		"e.full_name",
		"e.join_date",
		"e.plant_id",
		"pl.name AS plant_name",
		"e.department_id",
		"d.name AS department_name",
		"e.line_id",
		"l.name AS line_name",
		"e.position_id",
		"p.name AS position_name",
		"c.id AS current_contract_id",
		"c.contract_from",
		"c.contract_to",
		"c.basic_salary",
		"tc.id AS contract_type_id",
		"tc.name AS contract_type_name",
		"tc.code AS contract_type_code",
	).OrderAsc("c.contract_to").All()
	if err != nil {
		return nil, fmt.Errorf("list expiring contracts: %w", err)
	}

	stage, _ := loadStageSetting(ctx)
	today, _ := time.Parse("2006-01-02", todayStr)

	items := make([]v1.ContractExpiringItem, 0, len(rows))
	for _, row := range rows {
		cToStr := row["contract_to"].String()
		cTo, _ := time.Parse("2006-01-02", cToStr)
		daysRemaining := int(cTo.Sub(today).Hours() / 24)

		var urgency string
		if daysRemaining <= 15 {
			urgency = "URGENT_15"
		} else if daysRemaining <= 30 {
			urgency = "SOON_30"
		} else if daysRemaining <= 45 {
			urgency = "NORMAL_45"
		} else {
			urgency = "UPCOMING_60"
		}

		if req.UrgencyTier != "" && req.UrgencyTier != urgency {
			continue
		}

		joinDateStr := row["join_date"].String()
		joinDate, _ := time.Parse("2006-01-02", joinDateStr)
		tenureMonths := calculateMonthsBetween(joinDate, cTo)
		isUdcCapReached := tenureMonths >= stage.FdcCumulativeCapMonths

		// Check if evaluation already exists
		evalID := ""
		evalStatus := ""
		evalRow, _ := dbkit.Model(ctx, "tbl_contract_evaluation").
			Where("employee_id", row["employee_id"].String()).
			Where("current_contract_id", row["current_contract_id"].String()).
			OrderDesc("created_at").
			One()
		if !evalRow.IsEmpty() {
			evalID = evalRow["id"].String()
			evalStatus = evalRow["status"].String()
		}

		item := v1.ContractExpiringItem{
			EmployeeID:        row["employee_id"].String(),
			EmpCode:           row["emp_code"].String(),
			FullName:          row["full_name"].String(),
			CurrentContractID: row["current_contract_id"].String(),
			ContractFrom:      row["contract_from"].String(),
			ContractTo:        cToStr,
			DaysRemaining:     daysRemaining,
			UrgencyTier:       urgency,
			BasicSalary:       row["basic_salary"].Float64(),
			EvaluationID:      evalID,
			EvaluationStatus:  evalStatus,
			IsUdcCapReached:   isUdcCapReached,
		}
		if row["plant_id"].String() != "" {
			item.Plant = &v1.RefBrief{ID: row["plant_id"].String(), Name: row["plant_name"].String()}
		}
		if row["department_id"].String() != "" {
			item.Department = &v1.RefBrief{ID: row["department_id"].String(), Name: row["department_name"].String()}
		}
		if row["line_id"].String() != "" {
			item.Line = &v1.RefBrief{ID: row["line_id"].String(), Name: row["line_name"].String()}
		}
		if row["position_id"].String() != "" {
			item.Position = &v1.RefBrief{ID: row["position_id"].String(), Name: row["position_name"].String()}
		}
		if row["contract_type_id"].String() != "" {
			item.ContractType = &v1.RefBrief{
				ID:   row["contract_type_id"].String(),
				Name: row["contract_type_name"].String(),
				Code: row["contract_type_code"].String(),
			}
		}

		items = append(items, item)
	}

	return &v1.ContractExpiringListRes{
		Data:  items,
		Total: len(items),
	}, nil
}

func (s *positionCompensationService) ContractEvaluationList(ctx context.Context, req *v1.ContractEvaluationListReq) (*v1.ContractEvaluationListRes, error) {
	m := dbkit.Model(ctx, "tbl_contract_evaluation ev").
		LeftJoin("employees e", "e.id = ev.employee_id").
		LeftJoin("tbl_employee_contract c", "c.id = ev.current_contract_id").
		LeftJoin("tbl_employment_contract tc", "tc.id = c.employment_contract_id").
		LeftJoin("tbl_employment_contract stc", "stc.id = ev.suggested_contract_type_id").
		LeftJoin("plants pl", "pl.id = e.plant_id").
		LeftJoin("departments d", "d.id = e.department_id").
		LeftJoin("production_lines l", "l.id = e.line_id").
		LeftJoin("tbl_position p", "p.id = e.position_id")

	if req.Status != "" {
		m = m.Where("ev.status", req.Status)
	}
	if req.PlantID != "" {
		m = m.Where("e.plant_id", req.PlantID)
	}
	if req.DepartmentID != "" {
		m = m.Where("e.department_id", req.DepartmentID)
	}

	total, err := m.Count()
	if err != nil {
		return nil, fmt.Errorf("count evaluations: %w", err)
	}

	page := req.Page
	if page < 1 {
		page = 1
	}
	pageSize := req.PageSize
	if pageSize < 1 {
		pageSize = 50
	}

	rows, err := m.Fields(
		"ev.*",
		"e.emp_code",
		"e.full_name",
		"e.plant_id",
		"pl.name AS plant_name",
		"e.department_id",
		"d.name AS department_name",
		"e.line_id",
		"l.name AS line_name",
		"e.position_id",
		"p.name AS position_name",
		"c.contract_from",
		"c.contract_to",
		"tc.id AS current_contract_type_id",
		"tc.name AS current_contract_type_name",
		"tc.code AS current_contract_type_code",
		"stc.id AS suggested_contract_type_id",
		"stc.name AS suggested_contract_type_name",
		"stc.code AS suggested_contract_type_code",
	).Page(page, pageSize).OrderDesc("ev.created_at").All()
	if err != nil {
		return nil, fmt.Errorf("list evaluations: %w", err)
	}

	items := make([]v1.ContractEvaluationItem, 0, len(rows))
	for _, row := range rows {
		item := v1.ContractEvaluationItem{
			ID:                       row["id"].String(),
			EmployeeID:               row["employee_id"].String(),
			EmpCode:                  row["emp_code"].String(),
			FullName:                 row["full_name"].String(),
			CurrentContractID:        row["current_contract_id"].String(),
			CurrentContractFrom:      row["contract_from"].String(),
			CurrentContractTo:        row["contract_to"].String(),
			Status:                   row["status"].String(),
			SuggestedDurationMonths:  row["suggested_duration_months"].Int(),
			SuggestedContractFrom:    row["suggested_contract_from"].String(),
			SuggestedContractTo:      row["suggested_contract_to"].String(),
			IsUdcCapReached:          row["is_udc_cap_reached"].Bool(),
			DisciplinaryCount:        row["disciplinary_count"].Int(),
			SupervisorRecommendation: row["supervisor_recommendation"].String(),
			SupervisorNotes:          row["supervisor_notes"].String(),
			EvaluatedBy:              row["evaluated_by"].String(),
			EvaluatedAt:              row["evaluated_at"].String(),
			MgmtDecision:             row["mgmt_decision"].String(),
			ProposedStartDate:        row["proposed_start_date"].String(),
			ProposedEndDate:          row["proposed_end_date"].String(),
			WorkerDecision:           row["worker_decision"].String(),
			WorkerDecisionAt:         row["worker_decision_at"].String(),
			CreatedAt:                row["created_at"].String(),
			UpdatedAt:                row["updated_at"].String(),
		}
		if !row["attendance_rate"].IsEmpty() {
			ar := row["attendance_rate"].Float64()
			item.AttendanceRate = &ar
		}
		if !row["supervisor_score"].IsEmpty() {
			sc := row["supervisor_score"].Float64()
			item.SupervisorScore = &sc
		}
		if !row["proposed_basic_salary"].IsEmpty() {
			sal := row["proposed_basic_salary"].Float64()
			item.ProposedBasicSalary = &sal
		}
		if !row["proposed_duration_months"].IsEmpty() {
			dur := row["proposed_duration_months"].Int()
			item.ProposedDurationMonths = &dur
		}
		if row["plant_id"].String() != "" {
			item.Plant = &v1.RefBrief{ID: row["plant_id"].String(), Name: row["plant_name"].String()}
		}
		if row["department_id"].String() != "" {
			item.Department = &v1.RefBrief{ID: row["department_id"].String(), Name: row["department_name"].String()}
		}
		if row["line_id"].String() != "" {
			item.Line = &v1.RefBrief{ID: row["line_id"].String(), Name: row["line_name"].String()}
		}
		if row["position_id"].String() != "" {
			item.Position = &v1.RefBrief{ID: row["position_id"].String(), Name: row["position_name"].String()}
		}
		if row["current_contract_type_id"].String() != "" {
			item.CurrentContractType = &v1.RefBrief{
				ID:   row["current_contract_type_id"].String(),
				Name: row["current_contract_type_name"].String(),
				Code: row["current_contract_type_code"].String(),
			}
		}
		if row["suggested_contract_type_id"].String() != "" {
			item.SuggestedContractType = &v1.RefBrief{
				ID:   row["suggested_contract_type_id"].String(),
				Name: row["suggested_contract_type_name"].String(),
				Code: row["suggested_contract_type_code"].String(),
			}
		}

		items = append(items, item)
	}

	return &v1.ContractEvaluationListRes{
		Data: items,
		Page: v1.NewPageMeta(page, pageSize, total),
	}, nil
}

func (s *positionCompensationService) ContractEvaluationGenerateBatch(ctx context.Context, req *v1.ContractEvaluationGenerateBatchReq) (*v1.ContractEvaluationGenerateBatchRes, error) {
	withinDays := req.WithinDays
	if withinDays <= 0 {
		withinDays = loadContractExpiryAlertDays(ctx)
	}
	targetDate := time.Now().AddDate(0, 0, withinDays).Format("2006-01-02")
	tenantID := reqctx.TenantID(ctx)

	var count int
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		// Find expiring contracts with no active evaluation
		contracts, err := dbkit.Model(ctx, "tbl_employee_contract c").
			LeftJoin("employees e", "e.id = c.employee_id").
			Where("c.status", "ACTIVE").
			WhereNotNull("c.contract_to").
			Where("c.contract_to <= ?", targetDate).
			Where("e.is_archived", false).
			Fields("c.id", "c.employee_id", "c.contract_to").All()
		if err != nil {
			return err
		}

		for _, c := range contracts {
			cID := c["id"].String()
			empID := c["employee_id"].String()

			existing, _ := dbkit.Model(ctx, "tbl_contract_evaluation").
				Where("employee_id", empID).
				Where("current_contract_id", cID).
				One()
			if !existing.IsEmpty() {
				continue
			}

			sugg, err := SuggestNextContract(ctx, empID)
			if err != nil {
				continue
			}

			var suggTypeID *string
			if sugg.SuggestedContractType != nil {
				suggTypeID = &sugg.SuggestedContractType.ID
			}

			// Count disciplinary records
			discCount, _ := dbkit.Model(ctx, "employee_disciplinary_records").
				Where("employee_id", empID).
				Count()

			data := g.Map{
				"tenant_id":                  tenantID,
				"employee_id":                empID,
				"current_contract_id":        cID,
				"status":                     "PENDING_EVALUATION",
				"suggested_contract_type_id": suggTypeID,
				"suggested_duration_months":  sugg.SuggestedDurationMonths,
				"suggested_contract_from":    sugg.SuggestedContractFrom,
				"suggested_contract_to":      sugg.SuggestedContractTo,
				"is_udc_cap_reached":         sugg.IsUdcCapReached,
				"disciplinary_count":         discCount,
				"attendance_rate":            98.00, // default placeholder, synced with attendance module
				"created_at":                 nowSQL(),
				"updated_at":                 nowSQL(),
			}

			if _, err := dbkit.Model(ctx, "tbl_contract_evaluation").Data(data).Insert(); err == nil {
				count++
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.ContractEvaluationGenerateBatchRes{GeneratedCount: count}, nil
}

func (s *positionCompensationService) ContractEvaluationSupervisorScore(ctx context.Context, req *v1.ContractEvaluationSupervisorScoreReq) (*v1.ContractEvaluationSupervisorScoreRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		patch := g.Map{
			"supervisor_score":          req.SupervisorScore,
			"supervisor_recommendation": req.SupervisorRecommendation,
			"supervisor_notes":          req.SupervisorNotes,
			"evaluated_by":              reqctx.UserID(ctx),
			"evaluated_at":              nowSQL(),
			"status":                    "SUPERVISOR_EVALUATED",
			"updated_at":                nowSQL(),
		}
		if req.AttendanceRate != nil {
			patch["attendance_rate"] = *req.AttendanceRate
		}
		res, err := dbkit.Model(ctx, "tbl_contract_evaluation").Where("id", req.ID).Data(patch).Update()
		if err != nil {
			return err
		}
		aff, _ := res.RowsAffected()
		if aff == 0 {
			return apierr.NotFound("evaluation record not found")
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.ContractEvaluationSupervisorScoreRes{ID: req.ID, Status: "SUPERVISOR_EVALUATED"}, nil
}

func (s *positionCompensationService) ContractEvaluationMgmtDecision(ctx context.Context, req *v1.ContractEvaluationMgmtDecisionReq) (*v1.ContractEvaluationMgmtDecisionRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		evalRow, err := dbkit.Model(ctx, "tbl_contract_evaluation").Where("id", req.ID).One()
		if err != nil || evalRow.IsEmpty() {
			return apierr.NotFound("evaluation record not found")
		}

		empID := evalRow["employee_id"].String()
		curContractID := evalRow["current_contract_id"].String()

		targetStatus := "PENDING_WORKER_ACCEPTANCE"
		if req.MgmtDecision == "TERMINATE" {
			targetStatus = "COMPLETED_ENDED"
		} else if req.DirectExecute {
			targetStatus = "COMPLETED_RENEWED"
		}

		patch := g.Map{
			"mgmt_decision":            req.MgmtDecision,
			"proposed_basic_salary":    req.ProposedBasicSalary,
			"proposed_duration_months": req.ProposedDurationMonths,
			"proposed_start_date":      req.ProposedStartDate,
			"proposed_end_date":        req.ProposedEndDate,
			"mgmt_decided_by":          reqctx.UserID(ctx),
			"mgmt_decided_at":          nowSQL(),
			"status":                   targetStatus,
			"updated_at":               nowSQL(),
		}
		if req.ProposedContractTypeID != "" {
			patch["target_employment_contract_id"] = req.ProposedContractTypeID
		}

		if _, err := dbkit.Model(ctx, "tbl_contract_evaluation").Where("id", req.ID).Data(patch).Update(); err != nil {
			return err
		}

		// Direct renewal execution if requested
		if req.DirectExecute && req.MgmtDecision != "TERMINATE" {
			targetContractTypeID := req.ProposedContractTypeID
			if targetContractTypeID == "" {
				sugg, err := SuggestNextContract(ctx, empID)
				if err == nil && sugg.SuggestedContractType != nil {
					targetContractTypeID = sugg.SuggestedContractType.ID
				} else {
					stage, _ := loadStageSetting(ctx)
					if stage.PermanentContractTypeID != "" && (req.MgmtDecision == "AUTO_UDC" || evalRow["is_udc_cap_reached"].Bool()) {
						targetContractTypeID = stage.PermanentContractTypeID
					}
				}
			}

			// Supersede old contract
			_, _ = dbkit.Model(ctx, "tbl_employee_contract").Where("id", curContractID).Data(g.Map{
				"status":     "RENEWED",
				"updated_by": reqctx.UserID(ctx),
				"updated_at": nowSQL(),
			}).Update()

			// Create new contract
			var cTo *string
			if req.ProposedEndDate != "" && req.MgmtDecision != "AUTO_UDC" {
				cTo = &req.ProposedEndDate
			}
			salary := req.ProposedBasicSalary
			if salary <= 0 {
				emp, _ := dbkit.Model(ctx, "employees").Where("id", empID).One()
				salary = emp["basic_wage_monthly"].Float64()
			}
			var err error
			salary, err = FloorRenewalBasicWage(ctx, targetContractTypeID, salary)
			if err != nil {
				return err
			}

			newContract := g.Map{
				"tenant_id":              reqctx.TenantID(ctx),
				"employee_id":            empID,
				"employment_contract_id": targetContractTypeID,
				"contract_from":          req.ProposedStartDate,
				"contract_to":            cTo,
				"basic_salary":           salary,
				"status":                 "ACTIVE",
				"created_by":             reqctx.UserID(ctx),
				"updated_by":             reqctx.UserID(ctx),
				"created_at":             nowSQL(),
				"updated_at":             nowSQL(),
			}
			if _, err := dbkit.Model(ctx, "tbl_employee_contract").Data(newContract).Insert(); err != nil {
				return err
			}

			if err := syncEmployeeContractProfile(ctx, empID, targetContractTypeID, salary,
				"contract evaluation mgmt decision: employment_contract_id/basic_wage_monthly synced"); err != nil {
				return err
			}
		}

		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.ContractEvaluationMgmtDecisionRes{ID: req.ID, Status: "OK"}, nil
}

func (s *positionCompensationService) ContractBatchRenew(ctx context.Context, req *v1.ContractBatchRenewReq) (*v1.ContractBatchRenewRes, error) {
	tenantID := reqctx.TenantID(ctx)
	userID := reqctx.UserID(ctx)
	renewedIDs := make([]string, 0, len(req.Items))
	type renewedContractRef struct{ employeeID, contractID string }
	renewedRefs := make([]renewedContractRef, 0, len(req.Items))
	var udcCount, fdcCount int

	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		stage, _ := loadStageSetting(ctx)

		for _, item := range req.Items {
			// Check if permanent UDC or FDC BEFORE superseding the active contract,
			// because SuggestNextContract relies on inspecting the currently ACTIVE contract.
			targetTypeID := item.TargetContractTypeID
			endDate := item.EndDate
			if targetTypeID == "" {
				sugg, err := SuggestNextContract(ctx, item.EmployeeID)
				if err == nil && sugg.SuggestedContractType != nil {
					targetTypeID = sugg.SuggestedContractType.ID
					if sugg.IsUdcCapReached {
						udcCount++
					} else {
						fdcCount++
					}
					// We're the ones picking the type here, so we're also the authority on
					// whether it's open-ended — IsUdcCapReached is true both once the FDC cap is
					// merely reached (still a finite bridge term) and once the cap+bridge
					// threshold forces real UDC/Permanent conversion (see decideNextContract's
					// doc comment); a client can't tell those apart from IsUdcCapReached alone,
					// so trust our own SuggestedContractTo instead of whatever end_date it guessed.
					endDate = sugg.SuggestedContractTo
				}
			}

			// Supersede old active contract
			_, _ = dbkit.Model(ctx, "tbl_employee_contract").Where("id", item.CurrentContractID).Data(g.Map{
				"status":     "RENEWED",
				"updated_by": userID,
				"updated_at": nowSQL(),
			}).Update()

			var cTo *string
			if endDate != "" {
				cTo = &endDate
			}

			var basicSalary float64
			if item.NewBasicSalary != nil && *item.NewBasicSalary > 0 {
				basicSalary = *item.NewBasicSalary
			} else {
				emp, _ := dbkit.Model(ctx, "employees").Where("id", item.EmployeeID).One()
				basicSalary = emp["basic_wage_monthly"].Float64()
			}

			var err error
			basicSalary, err = FloorRenewalBasicWage(ctx, targetTypeID, basicSalary)
			if err != nil {
				return fmt.Errorf("floor renewal basic wage for %s: %w", item.EmployeeID, err)
			}

			newID := uuid.NewString()
			newContract := g.Map{
				"id":                     newID,
				"tenant_id":              tenantID,
				"employee_id":            item.EmployeeID,
				"employment_contract_id": targetTypeID,
				"contract_from":          item.StartDate,
				"contract_to":            cTo,
				"basic_salary":           basicSalary,
				"status":                 "ACTIVE",
				"created_by":             userID,
				"updated_by":             userID,
				"created_at":             nowSQL(),
				"updated_at":             nowSQL(),
			}

			// Postgres' driver doesn't support Result.LastInsertId() (no MySQL-style
			// auto-increment) — it always comes back 0, which is why generating the id client-side
			// is required here rather than reading it back from the insert result.
			if _, err := dbkit.Model(ctx, "tbl_employee_contract").Data(newContract).Insert(); err != nil {
				return fmt.Errorf("create renewed contract for %s: %w", item.EmployeeID, err)
			}
			renewedIDs = append(renewedIDs, newID)
			renewedRefs = append(renewedRefs, renewedContractRef{employeeID: item.EmployeeID, contractID: newID})

			if err := syncEmployeeContractProfile(ctx, item.EmployeeID, targetTypeID, basicSalary,
				"contract batch renew: employment_contract_id/basic_wage_monthly synced"); err != nil {
				return err
			}

			_ = stage
		}

		// Update evaluation status for batch items
		if len(req.EvaluationIDs) > 0 {
			_, _ = dbkit.Model(ctx, "tbl_contract_evaluation").
				WhereIn("id", req.EvaluationIDs).
				Data(g.Map{
					"status":     "COMPLETED_RENEWED",
					"updated_at": nowSQL(),
				}).Update()
		}

		return nil
	})
	if err != nil {
		return nil, err
	}

	// Pre-generate and store each renewed contract's PDF now, outside the transaction above, so a
	// later batch merge (ContractsPrintMerged) can just reuse the stored file instead of running
	// LibreOffice conversion for every contract at merge time. Done one at a time, after commit, so
	// slow subprocess/storage calls never hold the renewal transaction's DB locks open. Best-effort:
	// a contract missing a print template, or any other generation failure, must not fail or roll
	// back the renewal itself — it just falls back to on-demand generation next time it's printed.
	for _, ref := range renewedRefs {
		if _, _, _, err := generateContractPdfForContract(ctx, ref.employeeID, ref.contractID); err != nil {
			g.Log().Warningf(ctx, "contract batch renew: pre-generate pdf failed for contract %s (employee %s): %v",
				ref.contractID, ref.employeeID, err)
		}
	}

	return &v1.ContractBatchRenewRes{
		RenewedCount: len(req.Items),
		UdcConverted: udcCount,
		FdcRenewed:   fdcCount,
		RenewedIDs:   renewedIDs,
	}, nil
}

func (s *positionCompensationService) ContractMyPendingOffer(ctx context.Context, req *v1.ContractMyPendingOfferReq) (*v1.ContractMyPendingOfferRes, error) {
	userID := reqctx.UserID(ctx)
	// Find employee linked to this user or fallback to first pending
	var empID string
	userRow, _ := dbkit.Model(ctx, "users").Where("id", userID).One()
	if !userRow.IsEmpty() && userRow["employee_id"].String() != "" {
		empID = userRow["employee_id"].String()
	}

	m := dbkit.Model(ctx, "tbl_contract_evaluation ev").
		LeftJoin("employees e", "e.id = ev.employee_id").
		LeftJoin("tbl_employment_contract tc", "tc.id = ev.target_employment_contract_id").
		LeftJoin("plants pl", "pl.id = e.plant_id").
		LeftJoin("departments d", "d.id = e.department_id").
		LeftJoin("tbl_position p", "p.id = e.position_id").
		Where("ev.status", "PENDING_WORKER_ACCEPTANCE")

	if empID != "" {
		m = m.Where("ev.employee_id", empID)
	}

	row, err := m.Fields(
		"ev.id AS evaluation_id",
		"ev.employee_id",
		"ev.proposed_duration_months",
		"ev.proposed_start_date",
		"ev.proposed_end_date",
		"ev.proposed_basic_salary",
		"ev.created_at",
		"e.emp_code",
		"e.full_name",
		"tc.id AS contract_type_id",
		"tc.name AS contract_type_name",
		"tc.code AS contract_type_code",
		"pl.name AS plant_name",
		"d.name AS department_name",
		"p.name AS position_name",
	).OrderDesc("ev.updated_at").One()
	if err != nil || row.IsEmpty() {
		return nil, apierr.NotFound("no pending contract renewal offer found")
	}

	var targetType *v1.RefBrief
	if row["contract_type_id"].String() != "" {
		targetType = &v1.RefBrief{
			ID:   row["contract_type_id"].String(),
			Name: row["contract_type_name"].String(),
			Code: row["contract_type_code"].String(),
		}
	}

	return &v1.ContractMyPendingOfferRes{
		EvaluationID:         row["evaluation_id"].String(),
		EmployeeID:           row["employee_id"].String(),
		FullName:             row["full_name"].String(),
		EmpCode:              row["emp_code"].String(),
		ProposedContractType: targetType,
		ProposedDuration:     row["proposed_duration_months"].Int(),
		ProposedStartDate:    row["proposed_start_date"].String(),
		ProposedEndDate:      row["proposed_end_date"].String(),
		ProposedBasicSalary:  row["proposed_basic_salary"].Float64(),
		PlantName:            row["plant_name"].String(),
		DepartmentName:       row["department_name"].String(),
		PositionName:         row["position_name"].String(),
		CreatedAt:            row["created_at"].String(),
	}, nil
}

func (s *positionCompensationService) ContractWorkerDecision(ctx context.Context, req *v1.ContractWorkerDecisionReq) (*v1.ContractWorkerDecisionRes, error) {
	var isRenewed bool
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		evalRow, err := dbkit.Model(ctx, "tbl_contract_evaluation").Where("id", req.ID).One()
		if err != nil || evalRow.IsEmpty() {
			return apierr.NotFound("evaluation record not found")
		}

		empID := evalRow["employee_id"].String()
		curContractID := evalRow["current_contract_id"].String()
		targetTypeID := evalRow["target_employment_contract_id"].String()
		if targetTypeID == "" {
			targetTypeID = evalRow["suggested_contract_type_id"].String()
		}

		if req.Decision == "ACCEPTED" {
			isRenewed = true
			// Supersede old contract
			_, _ = dbkit.Model(ctx, "tbl_employee_contract").Where("id", curContractID).Data(g.Map{
				"status":     "RENEWED",
				"updated_by": reqctx.UserID(ctx),
				"updated_at": nowSQL(),
			}).Update()

			// Create new contract
			var cTo *string
			if end := evalRow["proposed_end_date"].String(); end != "" {
				cTo = &end
			} else if suggEnd := evalRow["suggested_contract_to"].String(); suggEnd != "" {
				cTo = &suggEnd
			}

			start := evalRow["proposed_start_date"].String()
			if start == "" {
				start = evalRow["suggested_contract_from"].String()
			}

			salary := evalRow["proposed_basic_salary"].Float64()
			if salary == 0 {
				emp, _ := dbkit.Model(ctx, "employees").Where("id", empID).One()
				salary = emp["basic_wage_monthly"].Float64()
			}
			var err error
			salary, err = FloorRenewalBasicWage(ctx, targetTypeID, salary)
			if err != nil {
				return err
			}

			newContract := g.Map{
				"tenant_id":              reqctx.TenantID(ctx),
				"employee_id":            empID,
				"employment_contract_id": targetTypeID,
				"contract_from":          start,
				"contract_to":            cTo,
				"basic_salary":           salary,
				"status":                 "ACTIVE",
				"created_by":             reqctx.UserID(ctx),
				"updated_by":             reqctx.UserID(ctx),
				"created_at":             nowSQL(),
				"updated_at":             nowSQL(),
			}
			if _, err := dbkit.Model(ctx, "tbl_employee_contract").Data(newContract).Insert(); err != nil {
				return err
			}

			if err := syncEmployeeContractProfile(ctx, empID, targetTypeID, salary,
				"worker accepted contract offer: employment_contract_id/basic_wage_monthly synced"); err != nil {
				return err
			}

			// Update evaluation status
			_, _ = dbkit.Model(ctx, "tbl_contract_evaluation").Where("id", req.ID).Data(g.Map{
				"worker_decision":       "ACCEPTED",
				"worker_decision_at":    nowSQL(),
				"worker_signature_data": req.SignatureData,
				"status":                "COMPLETED_RENEWED",
				"updated_at":            nowSQL(),
			}).Update()
		} else {
			// Worker declined offer
			_, _ = dbkit.Model(ctx, "tbl_contract_evaluation").Where("id", req.ID).Data(g.Map{
				"worker_decision":       "DECLINED",
				"worker_decision_at":    nowSQL(),
				"worker_signature_data": req.SignatureData,
				"status":                "WORKER_DECLINED",
				"updated_at":            nowSQL(),
			}).Update()
		}

		return nil
	})
	if err != nil {
		return nil, err
	}

	status := "WORKER_DECLINED"
	if isRenewed {
		status = "COMPLETED_RENEWED"
	}
	return &v1.ContractWorkerDecisionRes{
		ID:        req.ID,
		Status:    status,
		IsRenewed: isRenewed,
	}, nil
}

// evaluationCardData is one employee's worth of fields for the evaluation card — shared by both
// ContractEvaluationPrintPdf's built-in HTML card generator and its CONTRACT_EVALUATION
// template-merge path, so the two can never drift into showing different values for the same
// employee (the two rendering paths must agree on what "the card" says).
type evaluationCardData struct {
	EmployeeName      string
	EmployeeCode      string
	DepartmentLine    string
	ContractName      string
	ContractTo        string
	SalaryStr         string
	AttendanceRate    float64
	AttendanceRateStr string
	ScoreStr          string
	DisciplinaryCount int
}

func loadEvaluationCardData(ctx context.Context, empID string) (*evaluationCardData, error) {
	if err := EnsureEmployeeVisible(ctx, empID); err != nil {
		return nil, err
	}

	employeeRow, err := dbkit.Model(ctx, "employees").Where("id", empID).One()
	if err != nil {
		return nil, fmt.Errorf("load employee %s: %w", empID, err)
	}
	if employeeRow.IsEmpty() {
		return nil, apierr.NotFound(fmt.Sprintf("employee %s not found", empID))
	}

	contractRow, err := dbkit.ScopeEmployeeOwned(ctx, dbkit.Model(ctx, "tbl_employee_contract"), "employee_id").
		Where("employee_id", empID).
		Where("status", "ACTIVE").
		One()
	if err != nil {
		return nil, fmt.Errorf("load contract for employee %s: %w", empID, err)
	}

	var contractTypeRow gdb.Record
	if !contractRow.IsEmpty() {
		contractTypeRow, _ = dbkit.Model(ctx, "tbl_employment_contract").
			Where("id", contractRow["employment_contract_id"].String()).
			One()
	}

	evalRow, err := dbkit.Model(ctx, "tbl_contract_evaluation").
		Where("employee_id", empID).
		OrderDesc("created_at").
		One()
	if err != nil {
		return nil, fmt.Errorf("load evaluation for employee %s: %w", empID, err)
	}

	var disciplinaryCount int
	if !evalRow.IsEmpty() {
		disciplinaryCount = evalRow["disciplinary_count"].Int()
	} else {
		disciplinaryCount, _ = dbkit.Model(ctx, "employee_disciplinary_records").
			Where("employee_id", empID).
			Count()
	}

	// Lookups
	deptName, _ := lookupOneRefName(ctx, "departments", "name", "code", employeeRow["department_id"].String())
	lineName, _ := lookupOneRefName(ctx, "production_lines", "name", "code", employeeRow["line_id"].String())

	deptLine := deptName
	if lineName != "" {
		if deptLine != "" {
			deptLine += " • " + lineName
		} else {
			deptLine = lineName
		}
	}

	contractName := "Fixed Duration"
	if !contractTypeRow.IsEmpty() {
		contractName = contractTypeRow["name"].String()
	}

	contractTo := "—"
	if !contractRow.IsEmpty() && contractRow["contract_to"].String() != "" {
		contractTo = contractRow["contract_to"].String()
	}

	basicSalary := 0.0
	if !contractRow.IsEmpty() {
		basicSalary = contractRow["basic_salary"].Float64()
	}
	currency := employeeRow["currency"].String()
	if currency == "" {
		currency = "USD"
	}
	salaryStr := fmt.Sprintf("$%.2f", basicSalary)
	if currency != "USD" {
		salaryStr = fmt.Sprintf("%.2f %s", basicSalary, currency)
	}

	attendanceRate := 98.5
	if !evalRow.IsEmpty() && evalRow["attendance_rate"].Float64() > 0 {
		attendanceRate = evalRow["attendance_rate"].Float64()
	}

	scoreStr := "Pending Review"
	if !evalRow.IsEmpty() && evalRow["supervisor_score"].Float64() > 0 {
		scoreStr = fmt.Sprintf("%.1f / 100", evalRow["supervisor_score"].Float64())
	}

	return &evaluationCardData{
		EmployeeName:      employeeRow["full_name"].String(),
		EmployeeCode:      employeeRow["emp_code"].String(),
		DepartmentLine:    deptLine,
		ContractName:      contractName,
		ContractTo:        contractTo,
		SalaryStr:         salaryStr,
		AttendanceRate:    attendanceRate,
		AttendanceRateStr: fmt.Sprintf("%.1f%%", attendanceRate),
		ScoreStr:          scoreStr,
		DisciplinaryCount: disciplinaryCount,
	}, nil
}

// ContractEvaluationPrintPdf aggregates contract evaluation data for selected employees and
// produces a combined PDF (each employee on a fresh sheet), uploads it to S3, and returns a
// presigned URL.
//
// If a tenant has uploaded a current CONTRACT_EVALUATION document template and exactly one
// employee is selected, that template is mail-merged with the employee's data (mirroring
// Disciplinary Print's template-vs-fallback design — see disciplinary_service.go's PrintPdf).
// mailmerge.Merge only fills a single flat set of {{token}} placeholders into one document; it has
// no concept of a repeating "one card per employee" region, so a multi-employee bulk print always
// falls back to the built-in multi-card HTML generator below, which already knows how to lay out N
// employees with page breaks. No template, or more than one employee selected, uses that same
// fallback.
func (s *positionCompensationService) ContractEvaluationPrintPdf(ctx context.Context, req *v1.ContractEvaluationPrintPdfReq) (*v1.ContractEvaluationPrintPdfRes, error) {
	var (
		pdfBytes    []byte
		htmlContent string
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		companyNameVal, err := dbkit.Model(ctx, "tenants").Where("id", reqctx.TenantID(ctx)).Value("company_name")
		if err != nil {
			return fmt.Errorf("load company name: %w", err)
		}
		companyName := companyNameVal.String()
		if companyName == "" {
			companyName = "Garment Manufacturing Co., Ltd."
		}

		if len(req.EmployeeIDs) == 1 {
			templateRow, err := dbkit.Model(ctx, "tbl_template").
				Where("type", "CONTRACT_EVALUATION").
				Where("is_current", true).
				One()
			if err != nil {
				return fmt.Errorf("load template: %w", err)
			}
			if !templateRow.IsEmpty() {
				data, err := loadEvaluationCardData(ctx, req.EmployeeIDs[0])
				if err != nil {
					return err
				}

				// templatePath (the S3 object key, e.g.
				// "tenants/{id}/templates/{uuid}-{filename}.odt") carries the real file extension
				// mailmerge.Merge/pdfconvert.ToPDF dispatch on — templateRow["name"] is just the
				// tenant's human-readable label and isn't guaranteed to end in .odt/.docx at all.
				// See disciplinary_service.go's PrintPdf, which hit exactly this bug first.
				templatePath := templateRow["path"].String()

				reader, err := storage.Download(ctx, templatePath)
				if err != nil {
					return fmt.Errorf("download template: %w", err)
				}
				defer reader.Close()
				originalBytes, err := io.ReadAll(reader)
				if err != nil {
					return fmt.Errorf("read template bytes: %w", err)
				}

				fields := map[string]string{
					"company_name":       companyName,
					"employee_code":      data.EmployeeCode,
					"employee_name":      data.EmployeeName,
					"department_line":    data.DepartmentLine,
					"contract_type":      data.ContractName,
					"contract_expiry":    data.ContractTo,
					"basic_salary":       data.SalaryStr,
					"attendance_rate":    data.AttendanceRateStr,
					"score":              data.ScoreStr,
					"disciplinary_count": fmt.Sprintf("%d Warnings", data.DisciplinaryCount),
				}

				mergedBytes, ok, err := mailmerge.Merge(templatePath, originalBytes, fields)
				if err != nil {
					return fmt.Errorf("template mailmerge failed: %w", err)
				}
				if !ok {
					mergedBytes = originalBytes
				}

				pdfBytes, err = pdfconvert.ToPDF(ctx, templatePath, mergedBytes)
				if err != nil {
					return fmt.Errorf("template pdf conversion failed: %w", err)
				}
				return nil
			}
		}

		var cardsHTML bytes.Buffer
		cardsHTML.WriteString(`<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  body {
    font-family: "Liberation Sans", "DejaVu Sans", sans-serif;
    margin: 0;
    padding: 0;
    background-color: #ffffff;
  }
  .card {
    box-sizing: border-box;
    width: 100%;
    max-width: 800px;
    margin: 20px auto;
    padding: 24px;
    border: 1px solid #cbd5e1;
    border-radius: 12px;
    background-color: #ffffff;
  }
  .header {
    text-align: center;
    margin-bottom: 20px;
  }
  .header h3 {
    margin: 0 0 4px 0;
    font-size: 15px;
    text-transform: uppercase;
    font-weight: bold;
    color: #1e293b;
  }
  .header h4 {
    margin: 0;
    font-size: 11px;
    font-weight: 600;
    color: #64748b;
  }
  .info-grid {
    width: 100%;
    margin-top: 15px;
    margin-bottom: 15px;
    border-top: 1px solid #e2e8f0;
    border-bottom: 1px solid #e2e8f0;
    border-collapse: collapse;
  }
  .info-grid td {
    padding: 8px 4px;
    font-size: 11px;
    color: #334155;
    width: 50%;
  }
  .criteria-title {
    font-weight: bold;
    font-size: 11px;
    color: #1e293b;
    margin-top: 15px;
    margin-bottom: 8px;
  }
  .criteria-table {
    width: 100%;
    border-collapse: collapse;
    border: 1px solid #cbd5e1;
    font-size: 10px;
    margin-bottom: 20px;
  }
  .criteria-table th {
    background-color: #f1f5f9;
    border: 1px solid #cbd5e1;
    padding: 6px 8px;
    font-weight: bold;
    text-align: left;
    color: #475569;
  }
  .criteria-table td {
    border: 1px solid #cbd5e1;
    padding: 6px 8px;
    color: #334155;
  }
  .criteria-table td.center {
    text-align: center;
    font-weight: bold;
  }
  .footer-signatures {
    width: 100%;
    margin-top: 30px;
  }
  .footer-signatures td {
    width: 50%;
    text-align: center;
    font-size: 10px;
    color: #475569;
  }
  .signature-space {
    height: 50px;
  }
</style>
</head>
<body>`)

		for i, empID := range req.EmployeeIDs {
			data, err := loadEvaluationCardData(ctx, empID)
			if err != nil {
				return err
			}

			if i > 0 {
				cardsHTML.WriteString(`<p style="page-break-before: always; clear: both;"></p>`)
			}

			cardsHTML.WriteString(fmt.Sprintf(`
  <div class="card">
    <div class="header">
      <h3>%s</h3>
      <h4>EMPLOYMENT CONTRACT EVALUATION CARD (ប័ណ្ណវាយតម្លៃបន្តកិច្ចសន្យាការងារ)</h4>
    </div>

    <table class="info-grid">
      <tr>
        <td><strong>Worker Name / ឈ្មោះ:</strong> %s</td>
        <td><strong>Employee Code / អត្តលេខ:</strong> %s</td>
      </tr>
      <tr>
        <td><strong>Department / ផ្នែក:</strong> %s</td>
        <td><strong>Current Contract / កិច្ចសន្យាបច្ចុប្បន្ន:</strong> %s</td>
      </tr>
      <tr>
        <td><strong>Expiry Date / ផុតកំណត់:</strong> %s</td>
        <td><strong>Basic Salary / ប្រាក់ខែមូលដ្ឋាន:</strong> %s</td>
      </tr>
    </table>

    <div class="criteria-title">Evaluation Criteria / លក្ខណៈវិនិច្ឆ័យវាយតម្លៃ:</div>
    <table class="criteria-table">
      <thead>
        <tr>
          <th style="width: 8%%; text-align: center;">No.</th>
          <th style="width: 67%%;">Criteria / លក្ខខណ្ឌ</th>
          <th style="width: 25%%; text-align: center;">Score / Result</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="text-align: center;">1</td>
          <td>Attendance & Punctuality (វត្តមាន និងភាពទៀងទាត់)</td>
          <td class="center">%.1f%%</td>
        </tr>
        <tr>
          <td style="text-align: center;">2</td>
          <td>Productivity & Quality (ទិន្នផល និងគុណភាពការងារ)</td>
          <td class="center">%s</td>
        </tr>
        <tr>
          <td style="text-align: center;">3</td>
          <td>Factory Rules & Disciplinary (វិន័យ និងបទបញ្ជាផ្ទៃក្នុង)</td>
          <td class="center">%d Warnings</td>
        </tr>
      </tbody>
    </table>

    <table class="footer-signatures">
      <tr>
        <td>
          <p style="font-weight: bold; margin: 0 0 5px 0;">Line Supervisor Signature</p>
          <div class="signature-space"></div>
          <p style="margin: 0;">(ហត្ថលេខាប្រធានផ្នែក)</p>
        </td>
        <td>
          <p style="font-weight: bold; margin: 0 0 5px 0;">Factory / HR Manager Approval</p>
          <div class="signature-space"></div>
          <p style="margin: 0;">(ហត្ថលេខា និងត្រាអ្នកគ្រប់គ្រង)</p>
        </td>
      </tr>
    </table>
  </div>`,
				html.EscapeString(companyName),
				html.EscapeString(data.EmployeeName),
				html.EscapeString(data.EmployeeCode),
				html.EscapeString(data.DepartmentLine),
				html.EscapeString(data.ContractName),
				html.EscapeString(data.ContractTo),
				html.EscapeString(data.SalaryStr),
				data.AttendanceRate,
				html.EscapeString(data.ScoreStr),
				data.DisciplinaryCount,
			))
		}

		cardsHTML.WriteString(`
</body>
</html>`)
		htmlContent = cardsHTML.String()
		return nil
	})
	if err != nil {
		return nil, err
	}

	// The CONTRACT_EVALUATION template-merge path (single-employee, template present) already set
	// pdfBytes inside the transaction above and left htmlContent empty — only the built-in
	// multi-card HTML fallback still needs converting here.
	if pdfBytes == nil {
		pdfBytes, err = pdfconvert.ToPDF(ctx, "eval-report.html", []byte(htmlContent))
		if err != nil {
			return nil, apierr.Internal("evaluation cards pdf conversion failed: " + err.Error())
		}
	}

	// Upload to storage
	key := fmt.Sprintf("tenants/%s/evaluations/print-cards-%s.pdf", reqctx.TenantID(ctx), uuid.NewString())
	if _, err := storage.Upload(ctx, key, bytes.NewReader(pdfBytes), int64(len(pdfBytes)), "application/pdf"); err != nil {
		return nil, fmt.Errorf("upload evaluations pdf: %w", err)
	}

	url, err := storage.PresignedDownloadURL(ctx, key)
	if err != nil {
		return nil, fmt.Errorf("presign evaluations pdf: %w", err)
	}

	return &v1.ContractEvaluationPrintPdfRes{
		URL:              url,
		ExpiresInSeconds: 30,
	}, nil
}

// syncEmployeeContractProfile writes employment_contract_id + basic_wage_monthly onto the
// employees row after a renewal/evaluation decision and DiffAndLog's both fields so those
// employee-table changes aren't silent relative to PATCH /employees/:id.
func syncEmployeeContractProfile(ctx context.Context, employeeID, contractTypeID string, basicWage float64, changeReason string) error {
	before, err := dbkit.Model(ctx, "employees").Where("id", employeeID).One()
	if err != nil {
		return fmt.Errorf("sync employee contract profile: load: %w", err)
	}
	if before.IsEmpty() {
		return fmt.Errorf("sync employee contract profile: employee not found")
	}
	if _, err := dbkit.Model(ctx, "employees").Where("id", employeeID).Data(g.Map{
		"employment_contract_id": contractTypeID,
		"basic_wage_monthly":     basicWage,
		"updated_by":             reqctx.UserID(ctx),
		"updated_at":             nowSQL(),
	}).Update(); err != nil {
		return fmt.Errorf("sync employee contract profile: update: %w", err)
	}
	return audit.DiffAndLog(ctx, employeeID,
		map[string]any{
			"employment_contract_id": before["employment_contract_id"].String(),
			"basic_wage_monthly":     before["basic_wage_monthly"].String(),
		},
		map[string]any{
			"employment_contract_id": contractTypeID,
			"basic_wage_monthly":     basicWage,
		},
		changeReason)
}
