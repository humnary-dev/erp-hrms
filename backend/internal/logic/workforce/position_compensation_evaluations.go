package workforce

import (
	"context"
	"fmt"
	"time"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/gogf/gf/v2/frame/g"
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
			discCount, _ := dbkit.Model(ctx, "tbl_employee_disciplinary").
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
			// Supersede old contract
			_, _ = dbkit.Model(ctx, "tbl_employee_contract").Where("id", curContractID).Data(g.Map{
				"status":     "RENEWED",
				"updated_by": reqctx.UserID(ctx),
				"updated_at": nowSQL(),
			}).Update()

			// Create new contract
			var cTo *string
			if req.ProposedEndDate != "" {
				cTo = &req.ProposedEndDate
			}
			newContract := g.Map{
				"tenant_id":              reqctx.TenantID(ctx),
				"employee_id":            empID,
				"employment_contract_id": req.ProposedContractTypeID,
				"contract_from":          req.ProposedStartDate,
				"contract_to":            cTo,
				"basic_salary":           req.ProposedBasicSalary,
				"status":                 "ACTIVE",
				"created_by":             reqctx.UserID(ctx),
				"updated_by":             reqctx.UserID(ctx),
				"created_at":             nowSQL(),
				"updated_at":             nowSQL(),
			}
			if _, err := dbkit.Model(ctx, "tbl_employee_contract").Data(newContract).Insert(); err != nil {
				return err
			}

			// Update employee profile
			_, _ = dbkit.Model(ctx, "employees").Where("id", empID).Data(g.Map{
				"employment_contract_id": req.ProposedContractTypeID,
				"basic_wage_monthly":     req.ProposedBasicSalary,
				"updated_by":             reqctx.UserID(ctx),
				"updated_at":             nowSQL(),
			}).Update()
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
	var udcCount, fdcCount int

	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		stage, _ := loadStageSetting(ctx)

		for _, item := range req.Items {
			// Supersede old active contract
			_, _ = dbkit.Model(ctx, "tbl_employee_contract").Where("id", item.CurrentContractID).Data(g.Map{
				"status":     "RENEWED",
				"updated_by": userID,
				"updated_at": nowSQL(),
			}).Update()

			// Check if permanent UDC or FDC
			targetTypeID := item.TargetContractTypeID
			if targetTypeID == "" {
				sugg, err := SuggestNextContract(ctx, item.EmployeeID)
				if err == nil && sugg.SuggestedContractType != nil {
					targetTypeID = sugg.SuggestedContractType.ID
					if sugg.IsUdcCapReached {
						udcCount++
					} else {
						fdcCount++
					}
				}
			}

			var cTo *string
			if item.EndDate != "" {
				cTo = &item.EndDate
			}

			var basicSalary float64
			if item.NewBasicSalary != nil && *item.NewBasicSalary > 0 {
				basicSalary = *item.NewBasicSalary
			} else {
				emp, _ := dbkit.Model(ctx, "employees").Where("id", item.EmployeeID).One()
				basicSalary = emp["basic_wage_monthly"].Float64()
			}

			newContract := g.Map{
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

			res, err := dbkit.Model(ctx, "tbl_employee_contract").Data(newContract).Insert()
			if err != nil {
				return fmt.Errorf("create renewed contract for %s: %w", item.EmployeeID, err)
			}
			newID, _ := res.LastInsertId()
			renewedIDs = append(renewedIDs, fmt.Sprint(newID))

			// Update employee profile
			_, _ = dbkit.Model(ctx, "employees").Where("id", item.EmployeeID).Data(g.Map{
				"employment_contract_id": targetTypeID,
				"basic_wage_monthly":     basicSalary,
				"updated_by":             userID,
				"updated_at":             nowSQL(),
			}).Update()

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

			// Update employee profile
			_, _ = dbkit.Model(ctx, "employees").Where("id", empID).Data(g.Map{
				"employment_contract_id": targetTypeID,
				"basic_wage_monthly":     salary,
				"updated_by":             reqctx.UserID(ctx),
				"updated_at":             nowSQL(),
			}).Update()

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
