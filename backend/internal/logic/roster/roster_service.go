package roster

import (
	"context"
	"fmt"
	"time"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/roster"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type rosterService struct{}

func init() {
	service.RegisterRoster(&rosterService{})
}

// --- Shift Types Service ---

func (s *rosterService) ShiftTypeList(ctx context.Context, req *v1.ShiftTypeListReq) (*v1.ShiftTypeListRes, error) {
	var items []v1.ShiftTypeItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		rows, err := dbkit.Model(ctx, "shift_types").
			Where("is_active", true).
			OrderAsc("code").
			All()
		if err != nil {
			return fmt.Errorf("list shift_types: %w", err)
		}

		items = make([]v1.ShiftTypeItem, 0, len(rows))
		for _, row := range rows {
			item := v1.ShiftTypeItem{
				ID:                     row["id"].String(),
				ShiftID:                row["shift_id"].String(),
				Code:                   row["code"].String(),
				Name:                   row["name"].String(),
				OtherName:              row["other_name"].String(),
				LateGraceMinutes:       row["late_grace_minutes"].Int(),
				EarlyLeaveGraceMinutes: row["early_leave_grace_minutes"].Int(),
				ShiftPremium:           row["shift_premium"].Float64(),
				IsOTEligible:           row["is_ot_eligible"].Bool(),
				ColorHex:               row["color_hex"].String(),
				IsActive:               row["is_active"].Bool(),
			}
			if !row["day_of_week"].IsNil() {
				dow := row["day_of_week"].Int()
				item.DayOfWeek = &dow
			}
			if !row["start_time"].IsNil() {
				item.StartTime = row["start_time"].String()
			}
			if !row["end_time"].IsNil() {
				item.EndTime = row["end_time"].String()
			}
			if !row["night_shift_start"].IsNil() {
				item.NightShiftStart = row["night_shift_start"].String()
			}
			if !row["overtime_1_5x_start"].IsNil() {
				item.Overtime15xStart = row["overtime_1_5x_start"].String()
			}
			if !row["overtime_2x_start"].IsNil() {
				item.Overtime2xStart = row["overtime_2x_start"].String()
			}
			items = append(items, item)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.ShiftTypeListRes{Data: items}, nil
}

func (s *rosterService) ShiftTypeCreate(ctx context.Context, req *v1.ShiftTypeCreateReq) (*v1.ShiftTypeCreateRes, error) {
	tenantID := reqctx.TenantID(ctx)
	if tenantID == "" {
		return nil, apierr.Unauthenticated("unauthorized")
	}

	newID := uuid.New().String()
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		colorHex := req.ColorHex
		if colorHex == "" {
			colorHex = "#94A3B8"
		}
		data := g.Map{
			"id":                        newID,
			"tenant_id":                 tenantID,
			"shift_id":                  req.ShiftID,
			"code":                      req.Code,
			"name":                      req.Name,
			"other_name":                req.OtherName,
			"day_of_week":               req.DayOfWeek,
			"start_time":                nilIfEmpty(req.StartTime),
			"end_time":                  nilIfEmpty(req.EndTime),
			"night_shift_start":         nilIfEmpty(req.NightShiftStart),
			"overtime_1_5x_start":       nilIfEmpty(req.Overtime15xStart),
			"overtime_2x_start":         nilIfEmpty(req.Overtime2xStart),
			"late_grace_minutes":        req.LateGraceMinutes,
			"early_leave_grace_minutes": req.EarlyLeaveGraceMinutes,
			"shift_premium":             req.ShiftPremium,
			"is_ot_eligible":            req.IsOTEligible,
			"color_hex":                 colorHex,
			"is_active":                 true,
		}
		_, err := dbkit.Model(ctx, "shift_types").Data(data).Insert()
		return err
	})
	if err != nil {
		return nil, err
	}
	return &v1.ShiftTypeCreateRes{ID: newID}, nil
}

func (s *rosterService) ShiftTypePatch(ctx context.Context, req *v1.ShiftTypePatchReq) (*v1.ShiftTypePatchRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		data := g.Map{}
		if req.Name != nil {
			data["name"] = *req.Name
		}
		if req.OtherName != nil {
			data["other_name"] = *req.OtherName
		}
		if req.StartTime != nil {
			data["start_time"] = nilIfEmpty(*req.StartTime)
		}
		if req.EndTime != nil {
			data["end_time"] = nilIfEmpty(*req.EndTime)
		}
		if req.NightShiftStart != nil {
			data["night_shift_start"] = nilIfEmpty(*req.NightShiftStart)
		}
		if req.Overtime15xStart != nil {
			data["overtime_1_5x_start"] = nilIfEmpty(*req.Overtime15xStart)
		}
		if req.Overtime2xStart != nil {
			data["overtime_2x_start"] = nilIfEmpty(*req.Overtime2xStart)
		}
		if req.LateGraceMinutes != nil {
			data["late_grace_minutes"] = *req.LateGraceMinutes
		}
		if req.EarlyLeaveGraceMinutes != nil {
			data["early_leave_grace_minutes"] = *req.EarlyLeaveGraceMinutes
		}
		if req.ShiftPremium != nil {
			data["shift_premium"] = *req.ShiftPremium
		}
		if req.IsOTEligible != nil {
			data["is_ot_eligible"] = *req.IsOTEligible
		}
		if req.ColorHex != nil {
			data["color_hex"] = *req.ColorHex
		}
		if req.IsActive != nil {
			data["is_active"] = *req.IsActive
		}

		if len(data) == 0 {
			return nil
		}
		_, err := dbkit.Model(ctx, "shift_types").Where("id", req.ID).Data(data).Update()
		return err
	})
	if err != nil {
		return nil, err
	}
	return &v1.ShiftTypePatchRes{Success: true}, nil
}

// --- Roster Grid Service ---

func (s *rosterService) RosterGrid(ctx context.Context, req *v1.RosterGridReq) (*v1.RosterGridRes, error) {
	page := req.Page
	if page <= 0 {
		page = 1
	}
	pageSize := req.PageSize
	if pageSize <= 0 || pageSize > 100 {
		pageSize = 50
	}

	var res v1.RosterGridRes
	res.DateFrom = req.DateFrom
	res.DateTo = req.DateTo
	res.Page = page
	res.PageSize = pageSize

	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		// 1. Fetch employees
		empModel := dbkit.Model(ctx, "employees e").
			LeftJoin("departments d", "d.id = e.department_id").
			LeftJoin("tbl_position p", "p.id = e.position_id").
			Where("e.status", "ACTIVE")

		if req.DepartmentID != "" {
			empModel = empModel.Where("e.department_id", req.DepartmentID)
		}
		if req.PlantID != "" {
			empModel = empModel.Where("e.plant_id", req.PlantID)
		}
		if req.EmployeeID != "" {
			empModel = empModel.Where("e.id", req.EmployeeID)
		}

		totalCount, err := empModel.Count()
		if err != nil {
			return fmt.Errorf("count employees: %w", err)
		}
		res.TotalCount = totalCount

		empRows, err := empModel.Fields("e.id, e.emp_code, e.first_name, e.last_name, e.other_name, d.name as department_name, p.name as position_name").
			OrderAsc("e.emp_code").
			Page(page, pageSize).
			All()
		if err != nil {
			return fmt.Errorf("list employees: %w", err)
		}

		if len(empRows) == 0 {
			res.Employees = []v1.EmployeeRosterRow{}
			return nil
		}

		empIDs := make([]string, 0, len(empRows))
		empMap := make(map[string]*v1.EmployeeRosterRow, len(empRows))

		for _, er := range empRows {
			eID := er["id"].String()
			empIDs = append(empIDs, eID)
			fullName := fmt.Sprintf("%s %s", er["first_name"].String(), er["last_name"].String())
			if er["other_name"].String() != "" {
				fullName = fmt.Sprintf("%s (%s)", fullName, er["other_name"].String())
			}

			empMap[eID] = &v1.EmployeeRosterRow{
				EmployeeID:     eID,
				EmpCode:        er["emp_code"].String(),
				FullName:       fullName,
				DepartmentName: er["department_name"].String(),
				PositionName:   er["position_name"].String(),
				Shifts:         make(map[string]v1.DayShiftInfo),
				ConstraintsOK:  true,
			}
		}

		// 2. Fetch roster entries for these employees in date range
		entryModel := dbkit.Model(ctx, "roster_entries re").
			LeftJoin("shift_types st", "st.id = re.shift_type_id").
			WhereIn("re.employee_id", empIDs).
			WhereGTE("re.shift_date", req.DateFrom).
			WhereLTE("re.shift_date", req.DateTo)

		if req.Status != "" {
			entryModel = entryModel.Where("re.status", req.Status)
		}
		if req.ShiftType != "" {
			entryModel = entryModel.Where("st.code", req.ShiftType)
		}

		entryRows, err := entryModel.Fields("re.id, re.employee_id, re.shift_date, re.status, re.ot_hours, st.code as shift_code, st.name as shift_name, st.color_hex, st.night_shift_start, st.start_time, st.end_time").
			OrderAsc("re.shift_date").
			All()
		if err != nil {
			return fmt.Errorf("list roster entries: %w", err)
		}

		for _, row := range entryRows {
			eID := row["employee_id"].String()
			shiftDate := row["shift_date"].String()
			empRow, exists := empMap[eID]
			if !exists {
				continue
			}

			isNight := !row["night_shift_start"].IsNil()
			isOff := row["shift_code"].String() == "OFF"

			empRow.Shifts[shiftDate] = v1.DayShiftInfo{
				EntryID:   row["id"].String(),
				ShiftCode: row["shift_code"].String(),
				ShiftName: row["shift_name"].String(),
				ColorHex:  row["color_hex"].String(),
				Status:    row["status"].String(),
				OTHours:   row["ot_hours"].Float64(),
				IsNight:   isNight,
				IsOff:     isOff,
			}
		}

		// 3. Fetch OT usage summary
		otRows, err := dbkit.Model(ctx, "ot_usage_summary").
			WhereIn("employee_id", empIDs).
			Where("week_start = date_trunc('week', ?::date)", req.DateFrom).
			All()
		if err == nil {
			for _, r := range otRows {
				if empRow, ok := empMap[r["employee_id"].String()]; ok {
					empRow.WeeklyOTUsed = r["weekly_ot_hours"].Float64()
				}
			}
		}

		res.Employees = make([]v1.EmployeeRosterRow, 0, len(empRows))
		for _, eID := range empIDs {
			res.Employees = append(res.Employees, *empMap[eID])
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &res, nil
}

func (s *rosterService) SingleEmployeeRoster(ctx context.Context, req *v1.SingleEmployeeRosterReq) (*v1.SingleEmployeeRosterRes, error) {
	gridReq := &v1.RosterGridReq{
		EmployeeID: req.EmployeeID,
		DateFrom:   req.DateFrom,
		DateTo:     req.DateTo,
		Page:       1,
		PageSize:   1,
	}
	gridRes, err := s.RosterGrid(ctx, gridReq)
	if err != nil {
		return nil, err
	}
	if len(gridRes.Employees) == 0 {
		return nil, apierr.NotFound("record not found")
	}
	return &v1.SingleEmployeeRosterRes{Employee: gridRes.Employees[0]}, nil
}

func (s *rosterService) RosterEntryCreate(ctx context.Context, req *v1.RosterEntryCreateReq) (*v1.RosterEntryCreateRes, error) {
	tenantID := reqctx.TenantID(ctx)
	userID := reqctx.UserID(ctx)
	if tenantID == "" || userID == "" {
		return nil, apierr.Unauthenticated("unauthorized")
	}

	newID := uuid.New().String()
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		// Fetch shift type info for validation
		stRow, err := dbkit.Model(ctx, "shift_types").Where("id", req.ShiftTypeID).One()
		if err != nil || stRow.IsEmpty() {
			return fmt.Errorf("invalid shift_type_id: %w", err)
		}

		proposed := ShiftAssignment{
			Date:      req.ShiftDate,
			StartTime: stRow["start_time"].String(),
			EndTime:   stRow["end_time"].String(),
			IsNight:   !stRow["night_shift_start"].IsNil(),
			IsOff:     stRow["code"].String() == "OFF",
			OTHours:   req.OTHours,
		}

		// Fetch existing shifts in vicinity (+/- 7 days)
		d, pErr := time.Parse("2006-01-02", req.ShiftDate)
		if pErr != nil {
			return fmt.Errorf("invalid date format: %w", pErr)
		}
		from := d.AddDate(0, 0, -7).Format("2006-01-02")
		to := d.AddDate(0, 0, 7).Format("2006-01-02")

		existingRows, err := dbkit.Model(ctx, "roster_entries re").
			LeftJoin("shift_types st", "st.id = re.shift_type_id").
			Where("re.employee_id", req.EmployeeID).
			WhereGTE("re.shift_date", from).
			WhereLTE("re.shift_date", to).
			Fields("re.shift_date, st.code, st.start_time, st.end_time, st.night_shift_start, re.ot_hours").
			All()
		if err != nil {
			return fmt.Errorf("fetch existing shifts: %w", err)
		}

		var existing []ShiftAssignment
		for _, r := range existingRows {
			existing = append(existing, ShiftAssignment{
				Date:      r["shift_date"].String(),
				StartTime: r["start_time"].String(),
				EndTime:   r["end_time"].String(),
				IsNight:   !r["night_shift_start"].IsNil(),
				IsOff:     r["code"].String() == "OFF",
				OTHours:   r["ot_hours"].Float64(),
			})
		}

		// Run CBA validator
		vCtx := ValidationContext{
			ExistingAssignments:     existing,
			Proposed:                proposed,
			AllowNightStreakOverride: req.AllowNightStreakOverride,
		}
		violations := Validate(vCtx)
		for _, v := range violations {
			if v.Severity == SeverityHard {
				return fmt.Errorf("CBA rule violation (%s): %s", v.RuleCode, v.Message)
			}
		}

		// Insert or update roster entry
		data := g.Map{
			"id":            newID,
			"tenant_id":     tenantID,
			"employee_id":   req.EmployeeID,
			"shift_date":    req.ShiftDate,
			"shift_type_id": req.ShiftTypeID,
			"ot_hours":      req.OTHours,
			"ot_reason":     nilIfEmpty(req.OTReason),
			"status":        "DRAFT",
			"created_by":    userID,
			"updated_by":    userID,
		}

		_, err = dbkit.Model(ctx, "roster_entries").
			Data(data).
			OnConflict("employee_id, shift_date, shift_type_id").
			Save()
		return err
	})
	if err != nil {
		return nil, err
	}
	return &v1.RosterEntryCreateRes{ID: newID}, nil
}

func (s *rosterService) RosterEntryPut(ctx context.Context, req *v1.RosterEntryPutReq) (*v1.RosterEntryPutRes, error) {
	userID := reqctx.UserID(ctx)
	if userID == "" {
		return nil, apierr.Unauthenticated("unauthorized")
	}

	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		entry, err := dbkit.Model(ctx, "roster_entries").Where("id", req.ID).One()
		if err != nil || entry.IsEmpty() {
			return apierr.NotFound("record not found")
		}
		if entry["status"].String() == "LOCKED" {
			return fmt.Errorf("cannot modify locked roster entry")
		}

		data := g.Map{
			"shift_type_id": req.ShiftTypeID,
			"ot_hours":      req.OTHours,
			"ot_reason":     nilIfEmpty(req.OTReason),
			"updated_at":    time.Now(),
			"updated_by":    userID,
		}
		_, err = dbkit.Model(ctx, "roster_entries").Where("id", req.ID).Data(data).Update()
		return err
	})
	if err != nil {
		return nil, err
	}
	return &v1.RosterEntryPutRes{Success: true}, nil
}

func (s *rosterService) RosterEntryDelete(ctx context.Context, req *v1.RosterEntryDeleteReq) (*v1.RosterEntryDeleteRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		entry, err := dbkit.Model(ctx, "roster_entries").Where("id", req.ID).One()
		if err != nil || entry.IsEmpty() {
			return apierr.NotFound("record not found")
		}
		if entry["status"].String() != "DRAFT" {
			return fmt.Errorf("only DRAFT roster entries can be deleted")
		}
		_, err = dbkit.Model(ctx, "roster_entries").Where("id", req.ID).Delete()
		return err
	})
	if err != nil {
		return nil, err
	}
	return &v1.RosterEntryDeleteRes{Success: true}, nil
}

func (s *rosterService) RosterBulkAssign(ctx context.Context, req *v1.RosterBulkAssignReq) (*v1.RosterBulkAssignRes, error) {
	tenantID := reqctx.TenantID(ctx)
	userID := reqctx.UserID(ctx)
	if tenantID == "" || userID == "" {
		return nil, apierr.Unauthenticated("unauthorized")
	}

	createdCount := 0
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		start, err := time.Parse("2006-01-02", req.DateFrom)
		if err != nil {
			return fmt.Errorf("invalid date_from: %w", err)
		}
		end, err := time.Parse("2006-01-02", req.DateTo)
		if err != nil {
			return fmt.Errorf("invalid date_to: %w", err)
		}

		for _, empID := range req.EmployeeIDs {
			curr := start
			for !curr.After(end) {
				dateStr := curr.Format("2006-01-02")
				shiftTypeID := req.ShiftTypeID

				// Weekly Rest Day check (e.g. Sunday = 0)
				if req.OffDayOfWeek != nil && int(curr.Weekday()) == *req.OffDayOfWeek {
					// Lookup or assign OFF
				}

				entryData := g.Map{
					"id":            uuid.New().String(),
					"tenant_id":     tenantID,
					"employee_id":   empID,
					"shift_date":    dateStr,
					"shift_type_id": shiftTypeID,
					"status":        "DRAFT",
					"created_by":    userID,
					"updated_by":    userID,
				}

				_, err = dbkit.Model(ctx, "roster_entries").
					Data(entryData).
					OnConflict("employee_id, shift_date, shift_type_id").
					Save()
				if err != nil {
					return err
				}
				createdCount++
				curr = curr.AddDate(0, 0, 1)
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.RosterBulkAssignRes{CreatedCount: createdCount}, nil
}

func (s *rosterService) RosterPublish(ctx context.Context, req *v1.RosterPublishReq) (*v1.RosterPublishRes, error) {
	userID := reqctx.UserID(ctx)
	if userID == "" {
		return nil, apierr.Unauthenticated("unauthorized")
	}

	publishedCount := 0
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		m := dbkit.Model(ctx, "roster_entries").
			Where("status", "DRAFT").
			WhereGTE("shift_date", req.DateFrom).
			WhereLTE("shift_date", req.DateTo)

		if len(req.EmployeeIDs) > 0 {
			m = m.WhereIn("employee_id", req.EmployeeIDs)
		}

		res, err := m.Data(g.Map{
			"status":       "PUBLISHED",
			"published_at": time.Now(),
			"published_by": userID,
			"updated_at":   time.Now(),
			"updated_by":   userID,
		}).Update()
		if err != nil {
			return fmt.Errorf("publish roster: %w", err)
		}
		affected, _ := res.RowsAffected()
		publishedCount = int(affected)
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.RosterPublishRes{PublishedCount: publishedCount}, nil
}

func (s *rosterService) RosterConflicts(ctx context.Context, req *v1.RosterConflictsReq) (*v1.RosterConflictsRes, error) {
	var conflicts []v1.ConflictItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		// Detect unassigned employees
		unassignedRows, err := dbkit.Model(ctx, "employees e").
			LeftJoin("roster_entries re", "re.employee_id = e.id AND re.shift_date >= ? AND re.shift_date <= ?", req.DateFrom, req.DateTo).
			Where("e.status", "ACTIVE").
			Where("re.id IS NULL").
			Fields("e.id as employee_id, e.emp_code, e.first_name, e.last_name").
			Limit(50).
			All()
		if err == nil {
			for _, r := range unassignedRows {
				conflicts = append(conflicts, v1.ConflictItem{
					Type:        "UNASSIGNED",
					EmployeeID:  r["employee_id"].String(),
					EmpCode:     r["emp_code"].String(),
					FullName:    fmt.Sprintf("%s %s", r["first_name"].String(), r["last_name"].String()),
					Date:        req.DateFrom,
					Severity:    "WARNING",
					Description: "Employee has no shift assigned in the selected date range",
				})
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.RosterConflictsRes{Conflicts: conflicts}, nil
}

// --- Overtime Authorization Service ---

func (s *rosterService) OTRequestList(ctx context.Context, req *v1.OTRequestListReq) (*v1.OTRequestListRes, error) {
	var items []v1.OTRequestItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		m := dbkit.Model(ctx, "roster_entries re").
			InnerJoin("employees e", "e.id = re.employee_id").
			LeftJoin("departments d", "d.id = e.department_id").
			InnerJoin("shift_types st", "st.id = re.shift_type_id").
			WhereGT("re.ot_hours", 0)

		if req.Status == "PENDING" {
			m = m.WhereNull("re.ot_authorized_at")
		} else if req.Status == "AUTHORIZED" {
			m = m.WhereNotNull("re.ot_authorized_at")
		}

		rows, err := m.Fields("re.id as entry_id, e.id as employee_id, e.emp_code, e.first_name, e.last_name, d.name as department_name, re.shift_date, st.code as shift_code, re.ot_hours, re.ot_reason, re.status").
			OrderDesc("re.shift_date").
			All()
		if err != nil {
			return err
		}

		items = make([]v1.OTRequestItem, 0, len(rows))
		for _, r := range rows {
			items = append(items, v1.OTRequestItem{
				EntryID:        r["entry_id"].String(),
				EmployeeID:     r["employee_id"].String(),
				EmpCode:        r["emp_code"].String(),
				FullName:       fmt.Sprintf("%s %s", r["first_name"].String(), r["last_name"].String()),
				DepartmentName: r["department_name"].String(),
				ShiftDate:      r["shift_date"].String(),
				ShiftCode:      r["shift_code"].String(),
				OTHours:        r["ot_hours"].Float64(),
				OTReason:       r["ot_reason"].String(),
				Status:         r["status"].String(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.OTRequestListRes{Data: items}, nil
}

func (s *rosterService) OTAuthorize(ctx context.Context, req *v1.OTAuthorizeReq) (*v1.OTAuthorizeRes, error) {
	userID := reqctx.UserID(ctx)
	if userID == "" {
		return nil, apierr.Unauthenticated("unauthorized")
	}

	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		data := g.Map{
			"ot_authorized_by": userID,
			"ot_authorized_at": time.Now(),
			"updated_at":       time.Now(),
			"updated_by":       userID,
		}
		if req.OTHours != nil {
			data["ot_hours"] = *req.OTHours
		}
		_, err := dbkit.Model(ctx, "roster_entries").Where("id", req.ID).Data(data).Update()
		return err
	})
	if err != nil {
		return nil, err
	}
	return &v1.OTAuthorizeRes{Success: true}, nil
}

func (s *rosterService) OTReject(ctx context.Context, req *v1.OTRejectReq) (*v1.OTRejectRes, error) {
	userID := reqctx.UserID(ctx)
	if userID == "" {
		return nil, apierr.Unauthenticated("unauthorized")
	}

	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		data := g.Map{
			"ot_hours":   0,
			"ot_reason":  fmt.Sprintf("Rejected: %s", req.Reason),
			"updated_at": time.Now(),
			"updated_by": userID,
		}
		_, err := dbkit.Model(ctx, "roster_entries").Where("id", req.ID).Data(data).Update()
		return err
	})
	if err != nil {
		return nil, err
	}
	return &v1.OTRejectRes{Success: true}, nil
}

func (s *rosterService) OTUsageGet(ctx context.Context, req *v1.OTUsageGetReq) (*v1.OTUsageGetRes, error) {
	var res v1.OTUsageGetRes
	res.EmployeeID = req.EmployeeID
	res.WeeklyOTCap = 8.0
	res.MonthlyOTCap = 24.0

	dateStr := req.Date
	if dateStr == "" {
		dateStr = time.Now().Format("2006-01-02")
	}

	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		row, err := dbkit.Model(ctx, "ot_usage_summary").
			Where("employee_id", req.EmployeeID).
			Where("week_start = date_trunc('week', ?::date)", dateStr).
			One()
		if err == nil && !row.IsEmpty() {
			res.WeeklyOTHours = row["weekly_ot_hours"].Float64()
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &res, nil
}

// --- Shift Swaps Service ---

func (s *rosterService) SwapList(ctx context.Context, req *v1.SwapListReq) (*v1.SwapListRes, error) {
	var items []v1.SwapItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		m := dbkit.Model(ctx, "shift_swap_requests ssr").
			InnerJoin("employees req_emp", "req_emp.id = ssr.requester_id").
			LeftJoin("employees tgt_emp", "tgt_emp.id = ssr.target_id").
			InnerJoin("shift_types req_st", "req_st.id = ssr.requester_shift_id").
			InnerJoin("shift_types tgt_st", "tgt_st.id = ssr.target_shift_id")

		if req.Status != "" {
			m = m.Where("ssr.status", req.Status)
		}

		rows, err := m.Fields("ssr.id, ssr.requester_id, req_emp.first_name as req_fn, req_emp.last_name as req_ln, ssr.target_id, tgt_emp.first_name as tgt_fn, tgt_emp.last_name as tgt_ln, ssr.requester_date, ssr.target_date, ssr.requester_shift_id, req_st.code as req_code, ssr.target_shift_id, tgt_st.code as tgt_code, ssr.reason, ssr.status, ssr.created_at").
			OrderDesc("ssr.created_at").
			All()
		if err != nil {
			return err
		}

		items = make([]v1.SwapItem, 0, len(rows))
		for _, r := range rows {
			items = append(items, v1.SwapItem{
				ID:                 r["id"].String(),
				RequesterID:        r["requester_id"].String(),
				RequesterName:      fmt.Sprintf("%s %s", r["req_fn"].String(), r["req_ln"].String()),
				TargetID:           r["target_id"].String(),
				TargetName:         fmt.Sprintf("%s %s", r["tgt_fn"].String(), r["tgt_ln"].String()),
				RequesterDate:      r["requester_date"].String(),
				TargetDate:         r["target_date"].String(),
				RequesterShiftID:   r["requester_shift_id"].String(),
				RequesterShiftCode: r["req_code"].String(),
				TargetShiftID:      r["target_shift_id"].String(),
				TargetShiftCode:    r["tgt_code"].String(),
				Reason:             r["reason"].String(),
				Status:             r["status"].String(),
				CreatedAt:          r["created_at"].String(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.SwapListRes{Data: items}, nil
}

func (s *rosterService) SwapCreate(ctx context.Context, req *v1.SwapCreateReq) (*v1.SwapCreateRes, error) {
	tenantID := reqctx.TenantID(ctx)
	empID := reqctx.EmployeeID(ctx)
	if tenantID == "" {
		return nil, apierr.Unauthenticated("unauthorized")
	}
	if empID == "" {
		return nil, fmt.Errorf("user is not linked to an employee record")
	}

	newID := uuid.New().String()
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		data := g.Map{
			"id":                 newID,
			"tenant_id":          tenantID,
			"requester_id":       empID,
			"target_id":          nilIfEmpty(req.TargetID),
			"requester_date":     req.RequesterDate,
			"target_date":        req.TargetDate,
			"requester_shift_id": req.RequesterShiftID,
			"target_shift_id":    req.TargetShiftID,
			"reason":             req.Reason,
			"status":             "PENDING",
		}
		_, err := dbkit.Model(ctx, "shift_swap_requests").Data(data).Insert()
		return err
	})
	if err != nil {
		return nil, err
	}
	return &v1.SwapCreateRes{ID: newID}, nil
}

func (s *rosterService) SwapAccept(ctx context.Context, req *v1.SwapAcceptReq) (*v1.SwapAcceptRes, error) {
	empID := reqctx.EmployeeID(ctx)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		row, err := dbkit.Model(ctx, "shift_swap_requests").Where("id", req.ID).One()
		if err != nil || row.IsEmpty() {
			return apierr.NotFound("record not found")
		}
		if row["status"].String() != "PENDING" {
			return fmt.Errorf("swap request is not pending")
		}
		data := g.Map{"status": "ACCEPTED", "updated_at": time.Now()}
		if row["target_id"].String() == "" && empID != "" {
			data["target_id"] = empID // Claim open swap
		}
		_, err = dbkit.Model(ctx, "shift_swap_requests").Where("id", req.ID).Data(data).Update()
		return err
	})
	if err != nil {
		return nil, err
	}
	return &v1.SwapAcceptRes{Success: true}, nil
}

func (s *rosterService) SwapApprove(ctx context.Context, req *v1.SwapApproveReq) (*v1.SwapApproveRes, error) {
	userID := reqctx.UserID(ctx)
	if userID == "" {
		return nil, apierr.Unauthenticated("unauthorized")
	}

	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		swap, err := dbkit.Model(ctx, "shift_swap_requests").Where("id", req.ID).One()
		if err != nil || swap.IsEmpty() {
			return apierr.NotFound("record not found")
		}

		// Atomically swap the two roster entries
		reqEmpID := swap["requester_id"].String()
		reqDate := swap["requester_date"].String()
		reqNewShift := swap["target_shift_id"].String()

		tgtEmpID := swap["target_id"].String()
		tgtDate := swap["target_date"].String()
		tgtNewShift := swap["requester_shift_id"].String()

		if tgtEmpID != "" {
			// Update requester's entry
			_, err = dbkit.Model(ctx, "roster_entries").
				Where("employee_id", reqEmpID).
				Where("shift_date", reqDate).
				Data(g.Map{"shift_type_id": reqNewShift, "updated_at": time.Now(), "updated_by": userID}).
				Update()
			if err != nil {
				return fmt.Errorf("update requester entry: %w", err)
			}

			// Update target's entry
			_, err = dbkit.Model(ctx, "roster_entries").
				Where("employee_id", tgtEmpID).
				Where("shift_date", tgtDate).
				Data(g.Map{"shift_type_id": tgtNewShift, "updated_at": time.Now(), "updated_by": userID}).
				Update()
			if err != nil {
				return fmt.Errorf("update target entry: %w", err)
			}
		}

		_, err = dbkit.Model(ctx, "shift_swap_requests").
			Where("id", req.ID).
			Data(g.Map{
				"status":      "APPROVED",
				"approved_by": userID,
				"approved_at": time.Now(),
				"updated_at":  time.Now(),
			}).Update()
		return err
	})
	if err != nil {
		return nil, err
	}
	return &v1.SwapApproveRes{Success: true}, nil
}

func (s *rosterService) SwapReject(ctx context.Context, req *v1.SwapRejectReq) (*v1.SwapRejectRes, error) {
	userID := reqctx.UserID(ctx)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "shift_swap_requests").
			Where("id", req.ID).
			Data(g.Map{
				"status":           "REJECTED",
				"rejection_reason": req.Reason,
				"approved_by":      userID,
				"approved_at":      time.Now(),
				"updated_at":       time.Now(),
			}).Update()
		return err
	})
	if err != nil {
		return nil, err
	}
	return &v1.SwapRejectRes{Success: true}, nil
}

// --- Holiday Calendar Service ---

func (s *rosterService) HolidayList(ctx context.Context, req *v1.HolidayListReq) (*v1.HolidayListRes, error) {
	var items []v1.HolidayItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		m := dbkit.Model(ctx, "holiday_calendar")
		if req.DateFrom != "" {
			m = m.WhereGTE("holiday_to", req.DateFrom)
		}
		if req.DateTo != "" {
			m = m.WhereLTE("holiday_from", req.DateTo)
		}

		rows, err := m.OrderAsc("holiday_from").All()
		if err != nil {
			return err
		}

		items = make([]v1.HolidayItem, 0, len(rows))
		for _, r := range rows {
			items = append(items, v1.HolidayItem{
				ID:           r["id"].String(),
				HolidayFrom:  r["holiday_from"].String(),
				HolidayTo:    r["holiday_to"].String(),
				Name:         r["name"].String(),
				OtherName:    r["other_name"].String(),
				HolidayType:  r["holiday_type"].String(),
				AppliesToAll: r["applies_to_all"].Bool(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.HolidayListRes{Data: items}, nil
}

func (s *rosterService) HolidayCreate(ctx context.Context, req *v1.HolidayCreateReq) (*v1.HolidayCreateRes, error) {
	tenantID := reqctx.TenantID(ctx)
	if tenantID == "" {
		return nil, apierr.Unauthenticated("unauthorized")
	}

	newID := uuid.New().String()
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		data := g.Map{
			"id":             newID,
			"tenant_id":      tenantID,
			"holiday_from":   req.HolidayFrom,
			"holiday_to":     req.HolidayTo,
			"name":           req.Name,
			"other_name":     req.OtherName,
			"holiday_type":   req.HolidayType,
			"applies_to_all": req.AppliesToAll,
		}
		if len(req.PlantIDs) > 0 {
			data["plant_ids"] = gdb.Raw(fmt.Sprintf("ARRAY[%s]::uuid[]", formatUUIDArray(req.PlantIDs)))
		}
		_, err := dbkit.Model(ctx, "holiday_calendar").Data(data).Insert()
		return err
	})
	if err != nil {
		return nil, err
	}
	return &v1.HolidayCreateRes{ID: newID}, nil
}

func (s *rosterService) HolidayDelete(ctx context.Context, req *v1.HolidayDeleteReq) (*v1.HolidayDeleteRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "holiday_calendar").Where("id", req.ID).Delete()
		return err
	})
	if err != nil {
		return nil, err
	}
	return &v1.HolidayDeleteRes{Success: true}, nil
}

func nilIfEmpty(s string) interface{} {
	if s == "" {
		return nil
	}
	return s
}

func formatUUIDArray(ids []string) string {
	res := ""
	for i, id := range ids {
		if i > 0 {
			res += ","
		}
		res += fmt.Sprintf("'%s'", id)
	}
	return res
}
