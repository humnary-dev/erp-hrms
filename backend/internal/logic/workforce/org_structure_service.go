package workforce

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type orgStructureService struct{}

func init() {
	service.RegisterOrgStructure(&orgStructureService{})
}

func (s *orgStructureService) DepartmentTree(ctx context.Context, req *v1.DepartmentTreeReq) (*v1.DepartmentTreeRes, error) {
	var tree []v1.DepartmentTreeNode
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		rows, err := dbkit.Model(ctx, "departments").Where("is_active", true).OrderAsc("display_order_no").OrderAsc("code").All()
		if err != nil {
			return fmt.Errorf("department tree: %w", err)
		}

		plantIDs := make([]string, 0, len(rows))
		for _, row := range rows {
			plantIDs = append(plantIDs, row["plant_id"].String())
		}
		plantRefs, err := LookupRefs(ctx, "plants", "name", "code", plantIDs)
		if err != nil {
			return err
		}

		byParent := make(map[string][]v1.DepartmentTreeNode)
		nodesByID := make(map[string]*v1.DepartmentTreeNode, len(rows))
		var rootParents []string
		for _, row := range rows {
			plantID := row["plant_id"].String()
			node := v1.DepartmentTreeNode{
				ID:                  row["id"].String(),
				Name:                row["name"].String(),
				Code:                row["code"].String(),
				PlantID:             plantID,
				ParentDepartmentID:  row["parent_department_id"].String(),
				AuthorizedHeadcount: row["authorized_headcount"].Int(),
				DisplayOrderNo:      row["display_order_no"].Int(),
				IsActive:            row["is_active"].Bool(),
			}
			if r, ok := plantRefs[plantID]; ok {
				node.Plant = toRefBrief(&r)
			}
			parentID := row["parent_department_id"].String()
			nodesByID[node.ID] = &node
			byParent[parentID] = append(byParent[parentID], node)
			if parentID == "" {
				rootParents = append(rootParents, node.ID)
			}
		}

		var build func(parentID string) []v1.DepartmentTreeNode
		build = func(parentID string) []v1.DepartmentTreeNode {
			children := byParent[parentID]
			for i := range children {
				children[i].Children = build(children[i].ID)
			}
			return children
		}
		tree = build("")
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.DepartmentTreeRes{Data: tree}, nil
}

// requirePlant looks up an existing plants row by id, strictly — no code fallback, no
// first-plant-in-tenant fallback. The department-plant relationship is the FK plant_id, so a
// department create/update must reference a plant that already exists; it never accepts or
// matches on a plant name, and it never creates a plant on the department's behalf.
func requirePlant(ctx context.Context, tenantID, plantID string) (string, error) {
	if plantID == "" {
		return "", apierr.Validation("plant_id is required")
	}
	plant, err := dbkit.Model(ctx, "plants").Where("id", plantID).Where("tenant_id", tenantID).One()
	if err != nil {
		return "", fmt.Errorf("look up plant: %w", err)
	}
	if plant.IsEmpty() {
		return "", apierr.Validation("selected plant does not exist")
	}
	return plant["id"].String(), nil
}

// requireParentDepartment validates parent_department_id when supplied: it must exist in this
// tenant and must not be the department being saved (no self-parenting).
func requireParentDepartment(ctx context.Context, tenantID, parentDepartmentID, selfID string) (any, error) {
	if parentDepartmentID == "" {
		return nil, nil
	}
	if parentDepartmentID == selfID {
		return nil, apierr.Validation("a department cannot be its own parent")
	}
	parent, err := dbkit.Model(ctx, "departments").Where("id", parentDepartmentID).Where("tenant_id", tenantID).One()
	if err != nil {
		return nil, fmt.Errorf("look up parent department: %w", err)
	}
	if parent.IsEmpty() {
		return nil, apierr.Validation("selected parent department does not exist")
	}
	return parentDepartmentID, nil
}

func (s *orgStructureService) CreateDepartment(ctx context.Context, req *v1.DepartmentCreateReq) (*v1.DepartmentCreateRes, error) {
	tenantID := reqctx.TenantID(ctx)

	var deptID string
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		realPlantID, err := requirePlant(ctx, tenantID, req.PlantID)
		if err != nil {
			return err
		}
		parentID, err := requireParentDepartment(ctx, tenantID, req.ParentDepartmentID, "")
		if err != nil {
			return err
		}

		existing, err := dbkit.Model(ctx, "departments").Where("tenant_id", tenantID).Where("code", req.Code).One()
		if err != nil {
			return fmt.Errorf("check existing department code: %w", err)
		}
		if !existing.IsEmpty() {
			return apierr.Conflict("a department with this code already exists")
		}

		deptID = uuid.NewString()
		_, err = dbkit.Model(ctx, "departments").Data(g.Map{
			"id":                   deptID,
			"tenant_id":            tenantID,
			"plant_id":             realPlantID,
			"parent_department_id": parentID,
			"code":                 req.Code,
			"name":                 req.Name,
			"authorized_headcount": req.AuthorizedHeadcount,
			"display_order_no":     req.DisplayOrderNo,
			"is_active":            req.IsActive,
		}).Insert()
		if err != nil {
			return fmt.Errorf("create department: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.DepartmentCreateRes{ID: deptID}, nil
}

func (s *orgStructureService) UpdateDepartment(ctx context.Context, req *v1.DepartmentUpdateReq) (*v1.DepartmentUpdateRes, error) {
	tenantID := reqctx.TenantID(ctx)

	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		existing, err := dbkit.Model(ctx, "departments").Where("id", req.DepartmentID).Where("tenant_id", tenantID).One()
		if err != nil {
			return fmt.Errorf("look up department: %w", err)
		}
		if existing.IsEmpty() {
			return apierr.NotFound("department not found")
		}

		realPlantID, err := requirePlant(ctx, tenantID, req.PlantID)
		if err != nil {
			return err
		}
		parentID, err := requireParentDepartment(ctx, tenantID, req.ParentDepartmentID, req.DepartmentID)
		if err != nil {
			return err
		}

		dup, err := dbkit.Model(ctx, "departments").
			Where("tenant_id", tenantID).
			Where("code", req.Code).
			WhereNot("id", req.DepartmentID).
			One()
		if err != nil {
			return fmt.Errorf("check existing department code: %w", err)
		}
		if !dup.IsEmpty() {
			return apierr.Conflict("a department with this code already exists")
		}

		_, err = dbkit.Model(ctx, "departments").Where("id", req.DepartmentID).Where("tenant_id", tenantID).Data(g.Map{
			"plant_id":             realPlantID,
			"parent_department_id": parentID,
			"code":                 req.Code,
			"name":                 req.Name,
			"authorized_headcount": req.AuthorizedHeadcount,
			"display_order_no":     req.DisplayOrderNo,
			"is_active":            req.IsActive,
		}).Update()
		if err != nil {
			return fmt.Errorf("update department: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.DepartmentUpdateRes{ID: req.DepartmentID}, nil
}

func (s *orgStructureService) DeleteDepartment(ctx context.Context, req *v1.DepartmentDeleteReq) (*v1.DepartmentDeleteRes, error) {
	if err := CheckMasterDependencies(ctx, req.ID, []DependencyCheckSpec{
		{Table: "employees", FKColumn: "department_id", Label: "employee", FilterArchived: true},
		{Table: "departments", FKColumn: "parent_department_id", Label: "sub-department", FilterArchived: false},
		{Table: "production_lines", FKColumn: "department_id", Label: "production line", FilterArchived: false},
	}); err != nil {
		return nil, err
	}

	tenantID := reqctx.TenantID(ctx)
	_, err := dbkit.Model(ctx, "departments").
		Where("id", req.ID).
		Where("tenant_id", tenantID).
		Delete()
	if err != nil {
		return nil, fmt.Errorf("delete department: %w", err)
	}

	return &v1.DepartmentDeleteRes{ID: req.ID}, nil
}

func (s *orgStructureService) PlantList(ctx context.Context, req *v1.PlantListReq) (*v1.PlantListRes, error) {
	var items []v1.PlantListItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		rows, err := dbkit.Model(ctx, "plants").Where("is_active", true).All()
		if err != nil {
			return fmt.Errorf("plant list: %w", err)
		}
		for _, row := range rows {
			count, err := dbkit.Model(ctx, "employees").
				Where("plant_id", row["id"].String()).
				Where("is_archived", false).
				Count()
			if err != nil {
				return err
			}
			items = append(items, v1.PlantListItem{
				ID: row["id"].String(), Name: row["name"].String(), Code: row["code"].String(), Headcount: count,
				AuthorizedHeadcount: row["authorized_headcount"].Int(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.PlantListRes{Data: items}, nil
}

func (s *orgStructureService) CostCenterList(ctx context.Context, req *v1.CostCenterListReq) (*v1.CostCenterListRes, error) {
	var items []v1.CostCenterListItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		rows, err := dbkit.Model(ctx, "cost_centers").Where("is_active", true).All()
		if err != nil {
			return fmt.Errorf("cost center list: %w", err)
		}
		for _, row := range rows {
			items = append(items, v1.CostCenterListItem{
				ID: row["id"].String(), Name: row["name"].String(), Code: row["code"].String(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.CostCenterListRes{Data: items}, nil
}

// ShiftList is the Core-Shared Master "Master Shifts" catalog (tbl_shift) — the shift schedules
// themselves, not any one employee's or department's assignment to one (those are separate FK
// lookups elsewhere via refs.go/DepartmentShiftList).
func (s *orgStructureService) ShiftList(ctx context.Context, req *v1.ShiftListReq) (*v1.ShiftListRes, error) {
	var items []v1.ShiftListItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		rows, err := dbkit.Model(ctx, "tbl_shift").All()
		if err != nil {
			return fmt.Errorf("shift list: %w", err)
		}
		for _, row := range rows {
			items = append(items, v1.ShiftListItem{
				ID:                 row["id"].String(),
				Name:               row["name"].String(),
				Code:               row["code"].String(),
				WorkingDayPerMonth: row["working_day_per_month"].Int(),
				WorkingHourPerDay:  row["working_hour_per_day"].Float64(),
				OffDay:             row["off_day"].Int(),
				IsActive:           row["is_active"].Bool(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.ShiftListRes{Data: items}, nil
}

// UserList is the Core-Shared Master "Users & Accounts" directory — deliberately never selects
// password_hash; only the columns named in UserListItem are read out of each row.
func (s *orgStructureService) UserList(ctx context.Context, req *v1.UserListReq) (*v1.UserListRes, error) {
	var items []v1.UserListItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		rows, err := dbkit.Model(ctx, "users").
			Fields("id", "email", "full_name", "role", "is_active", "mfa_enabled", "last_login_at").
			All()
		if err != nil {
			return fmt.Errorf("user list: %w", err)
		}
		for _, row := range rows {
			items = append(items, v1.UserListItem{
				ID:          row["id"].String(),
				Email:       row["email"].String(),
				FullName:    row["full_name"].String(),
				Role:        row["role"].String(),
				IsActive:    row["is_active"].Bool(),
				MfaEnabled:  row["mfa_enabled"].Bool(),
				LastLoginAt: row["last_login_at"].String(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.UserListRes{Data: items}, nil
}

// LocationList is the Core-Shared Master "Locations & Facilities" catalog (tbl_location) — a
// physical site/campus/SEZ zone, standalone from `plants` for now (see the migration's comment).
func (s *orgStructureService) LocationList(ctx context.Context, req *v1.LocationListReq) (*v1.LocationListRes, error) {
	var items []v1.LocationListItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		rows, err := dbkit.Model(ctx, "tbl_location").Where("is_active", true).All()
		if err != nil {
			return fmt.Errorf("location list: %w", err)
		}
		for _, row := range rows {
			items = append(items, v1.LocationListItem{
				ID:       row["id"].String(),
				Name:     row["name"].String(),
				City:     row["city"].String(),
				Country:  row["country"].String(),
				Address:  row["address"].String(),
				IsActive: row["is_active"].Bool(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.LocationListRes{Data: items}, nil
}

// DepartmentShiftList is the Core-Shared Master "Department Shift Mappings" catalog
// (department_shift_assignments) — which shift group(s) each department runs, plus how many
// currently-active employees sit in that exact department+shift combination.
func (s *orgStructureService) DepartmentShiftList(ctx context.Context, req *v1.DepartmentShiftListReq) (*v1.DepartmentShiftListRes, error) {
	var items []v1.DepartmentShiftListItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		rows, err := dbkit.Model(ctx, "department_shift_assignments").All()
		if err != nil {
			return fmt.Errorf("department shift list: %w", err)
		}

		deptIDs := make([]string, 0, len(rows))
		shiftIDs := make([]string, 0, len(rows))
		for _, row := range rows {
			deptIDs = append(deptIDs, row["department_id"].String())
			shiftIDs = append(shiftIDs, row["shift_id"].String())
		}
		depts, err := LookupRefs(ctx, "departments", "name", "code", deptIDs)
		if err != nil {
			return err
		}
		shifts, err := LookupRefs(ctx, "tbl_shift", "name", "code", shiftIDs)
		if err != nil {
			return err
		}

		for _, row := range rows {
			deptID := row["department_id"].String()
			shiftID := row["shift_id"].String()
			activeWorkers, err := dbkit.Model(ctx, "employees").
				Where("department_id", deptID).
				Where("shift_id", shiftID).
				Where("is_archived", false).
				Count()
			if err != nil {
				return fmt.Errorf("department shift list: count active workers: %w", err)
			}
			items = append(items, v1.DepartmentShiftListItem{
				ID:            row["id"].String(),
				Department:    refOrZero(depts, deptID),
				Shift:         refOrZero(shifts, shiftID),
				ActiveWorkers: activeWorkers,
				IsActive:      row["is_active"].Bool(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.DepartmentShiftListRes{Data: items}, nil
}

// refOrZero is refOptional's non-pointer counterpart for response fields typed as a plain
// v1.RefBrief (always-present FK, per the NOT NULL columns backing it) rather than *v1.RefBrief.
func refOrZero(refs map[string]RefBrief, id string) v1.RefBrief {
	if r := refOptional(refs, id); r != nil {
		return *r
	}
	return v1.RefBrief{}
}

func (s *orgStructureService) Headcount(ctx context.Context, req *v1.HeadcountReq) (*v1.HeadcountRes, error) {
	var rowsOut []v1.HeadcountRow
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		depts, err := dbkit.Model(ctx, "departments").Where("is_active", true).All()
		if err != nil {
			return fmt.Errorf("headcount: %w", err)
		}
		plantIDs := make([]string, 0, len(depts))
		for _, d := range depts {
			plantIDs = append(plantIDs, d["plant_id"].String())
		}
		plantRefs, err := LookupRefs(ctx, "plants", "name", "code", plantIDs)
		if err != nil {
			return err
		}

		// PLANT_MANAGER's scope confines this to their own plant (§4.2's PLANT_MGR row) —
		// resolved at auth time onto reqctx.PlantID.
		plantScope := reqctx.PlantID(ctx)

		for _, d := range depts {
			deptPlantID := d["plant_id"].String()
			if plantScope != "" && deptPlantID != plantScope {
				continue
			}
			actual, err := dbkit.Model(ctx, "employees").
				Where("department_id", d["id"].String()).
				Where("is_archived", false).
				Count()
			if err != nil {
				return err
			}
			plantRef := v1.RefBrief{}
			if r, ok := plantRefs[deptPlantID]; ok {
				plantRef = v1.RefBrief{ID: r.ID, Name: r.Name, Code: r.Code}
			}

			lines, err := dbkit.Model(ctx, "production_lines").
				Where("department_id", d["id"].String()).
				Where("is_active", true).
				OrderAsc("display_order_no").
				All()
			if err != nil {
				return fmt.Errorf("headcount: load lines for department %s: %w", d["id"].String(), err)
			}
			lineRows := make([]v1.LineHeadcountRow, 0, len(lines))
			for _, l := range lines {
				lineActual, err := dbkit.Model(ctx, "employees").
					Where("line_id", l["id"].String()).
					Where("is_archived", false).
					Count()
				if err != nil {
					return err
				}
				lineRows = append(lineRows, v1.LineHeadcountRow{
					Line:            v1.RefBrief{ID: l["id"].String(), Name: l["name"].String(), Code: l["code"].String()},
					ActualHeadcount: lineActual,
				})
			}

			rowsOut = append(rowsOut, v1.HeadcountRow{
				Department:          v1.RefBrief{ID: d["id"].String(), Name: d["name"].String(), Code: d["code"].String()},
				Plant:               plantRef,
				AuthorizedHeadcount: d["authorized_headcount"].Int(),
				ActualHeadcount:     actual,
				Lines:               lineRows,
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.HeadcountRes{Data: rowsOut}, nil
}

func (s *orgStructureService) ProductionLineList(ctx context.Context, req *v1.ProductionLineListReq) (*v1.ProductionLineListRes, error) {
	tenantID := reqctx.TenantID(ctx)
	model := dbkit.Model(ctx, "production_lines").Where("tenant_id", tenantID)

	if req.PlantID != "" {
		model = model.Where("plant_id", req.PlantID)
	}
	if req.DepartmentID != "" {
		model = model.Where("department_id", req.DepartmentID)
	}

	rows, err := model.Order("display_order_no ASC, code ASC").All()
	if err != nil {
		return nil, fmt.Errorf("production line list: %w", err)
	}

	plantIDs := make([]string, 0, len(rows))
	deptIDs := make([]string, 0, len(rows))
	for _, r := range rows {
		if pID := r["plant_id"].String(); pID != "" {
			plantIDs = append(plantIDs, pID)
		}
		if dID := r["department_id"].String(); dID != "" {
			deptIDs = append(deptIDs, dID)
		}
	}

	plantRefs, _ := LookupRefs(ctx, "plants", "name", "code", plantIDs)
	deptRefs, _ := LookupRefs(ctx, "departments", "name", "code", deptIDs)

	items := make([]v1.ProductionLineListItem, 0, len(rows))
	for _, r := range rows {
		item := v1.ProductionLineListItem{
			ID:             r["id"].String(),
			Code:           r["code"].String(),
			Name:           r["name"].String(),
			Section:        r["section"].String(),
			PlantID:        r["plant_id"].String(),
			DepartmentID:   r["department_id"].String(),
			DisplayOrderNo: r["display_order_no"].Int(),
			IsActive:       r["is_active"].Bool(),
		}
		if pRef, ok := plantRefs[item.PlantID]; ok {
			item.Plant = toRefBrief(&pRef)
		}
		if dRef, ok := deptRefs[item.DepartmentID]; ok {
			item.Department = toRefBrief(&dRef)
		}
		items = append(items, item)
	}

	return &v1.ProductionLineListRes{Data: items}, nil
}

func (s *orgStructureService) ProductionLineCreate(ctx context.Context, req *v1.ProductionLineCreateReq) (*v1.ProductionLineCreateRes, error) {
	tenantID := reqctx.TenantID(ctx)

	if _, err := requirePlant(ctx, tenantID, req.PlantID); err != nil {
		return nil, err
	}

	lineID := uuid.NewString()
	_, err := dbkit.Model(ctx, "production_lines").Data(g.Map{
		"id":               lineID,
		"tenant_id":        tenantID,
		"plant_id":         req.PlantID,
		"department_id":    req.DepartmentID,
		"code":             req.Code,
		"name":             req.Name,
		"section":          nullableString(req.Section),
		"display_order_no": req.DisplayOrderNo,
		"is_active":        req.IsActive,
	}).Insert()
	if err != nil {
		return nil, fmt.Errorf("create production line: %w", err)
	}
	return &v1.ProductionLineCreateRes{ID: lineID}, nil
}

func (s *orgStructureService) ProductionLinePatch(ctx context.Context, req *v1.ProductionLinePatchReq) (*v1.ProductionLinePatchRes, error) {
	tenantID := reqctx.TenantID(ctx)
	data := g.Map{}

	if req.Code != nil {
		data["code"] = *req.Code
	}
	if req.Name != nil {
		data["name"] = *req.Name
	}
	if req.PlantID != nil {
		if _, err := requirePlant(ctx, tenantID, *req.PlantID); err != nil {
			return nil, err
		}
		data["plant_id"] = *req.PlantID
	}
	if req.DepartmentID != nil {
		data["department_id"] = *req.DepartmentID
	}
	if req.Section != nil {
		data["section"] = nullableString(*req.Section)
	}
	if req.DisplayOrderNo != nil {
		data["display_order_no"] = *req.DisplayOrderNo
	}
	if req.IsActive != nil {
		data["is_active"] = *req.IsActive
	}

	_, err := dbkit.Model(ctx, "production_lines").
		Where("id", req.ID).
		Where("tenant_id", tenantID).
		Data(data).
		Update()
	if err != nil {
		return nil, fmt.Errorf("update production line: %w", err)
	}

	return &v1.ProductionLinePatchRes{ID: req.ID}, nil
}

func (s *orgStructureService) ProductionLineDelete(ctx context.Context, req *v1.ProductionLineDeleteReq) (*v1.ProductionLineDeleteRes, error) {
	if err := CheckMasterDependencies(ctx, req.ID, []DependencyCheckSpec{
		{Table: "employees", FKColumn: "line_id", Label: "employee", FilterArchived: true},
	}); err != nil {
		return nil, err
	}

	tenantID := reqctx.TenantID(ctx)
	_, err := dbkit.Model(ctx, "production_lines").
		Where("id", req.ID).
		Where("tenant_id", tenantID).
		Delete()
	if err != nil {
		return nil, fmt.Errorf("delete production line: %w", err)
	}

	return &v1.ProductionLineDeleteRes{ID: req.ID}, nil
}

func (s *orgStructureService) getSupervisorBrief(ctx context.Context, tenantID, employeeID string) (*v1.OrgChartSupervisorBrief, error) {
	if employeeID == "" {
		return nil, nil
	}
	emp, err := dbkit.Model(ctx, "employees").
		Fields("id", "emp_code", "first_name", "last_name", "position_id", "photo_url").
		Where("id", employeeID).
		Where("tenant_id", tenantID).
		One()
	if err != nil {
		return nil, fmt.Errorf("get supervisor employee: %w", err)
	}
	if emp.IsEmpty() {
		return nil, nil
	}

	jobTitle := ""
	posID := emp["position_id"].String()
	if posID != "" {
		pos, _ := dbkit.Model(ctx, "tbl_position").Fields("name").Where("id", posID).Where("tenant_id", tenantID).One()
		if !pos.IsEmpty() {
			jobTitle = pos["name"].String()
		}
	}

	return &v1.OrgChartSupervisorBrief{
		ID:        emp["id"].String(),
		EmpCode:   emp["emp_code"].String(),
		FirstName: emp["first_name"].String(),
		LastName:  emp["last_name"].String(),
		JobTitle:  jobTitle,
		PhotoURL:  emp["photo_url"].String(),
	}, nil
}

func (s *orgStructureService) OrgChart(ctx context.Context, req *v1.OrgChartReq) (*v1.OrgChartRes, error) {
	tenantID := reqctx.TenantID(ctx)

	// 1. Fetch plants
	plantRows, err := dbkit.Model(ctx, "plants").
		Where("tenant_id", tenantID).
		OrderAsc("code").
		All()
	if err != nil {
		return nil, fmt.Errorf("org chart plants: %w", err)
	}

	// 2. Fetch departments
	deptRows, err := dbkit.Model(ctx, "departments").
		Where("tenant_id", tenantID).
		OrderAsc("display_order_no").OrderAsc("code").
		All()
	if err != nil {
		return nil, fmt.Errorf("org chart departments: %w", err)
	}

	// 3. Fetch production lines
	lineRows, err := dbkit.Model(ctx, "production_lines").
		Where("tenant_id", tenantID).
		OrderAsc("display_order_no").OrderAsc("code").
		All()
	if err != nil {
		return nil, fmt.Errorf("org chart lines: %w", err)
	}

	// 4. Collect all supervisor IDs
	supervisorIDMap := make(map[string]bool)
	for _, r := range plantRows {
		if id := r["supervisor_employee_id"].String(); id != "" {
			supervisorIDMap[id] = true
		}
	}
	for _, r := range deptRows {
		if id := r["supervisor_employee_id"].String(); id != "" {
			supervisorIDMap[id] = true
		}
	}
	for _, r := range lineRows {
		if id := r["supervisor_employee_id"].String(); id != "" {
			supervisorIDMap[id] = true
		}
	}

	supervisorBriefMap := make(map[string]*v1.OrgChartSupervisorBrief)
	if len(supervisorIDMap) > 0 {
		var supIDs []string
		for id := range supervisorIDMap {
			supIDs = append(supIDs, id)
		}
		supRows, _ := dbkit.Model(ctx, "employees").
			Fields("id", "emp_code", "first_name", "last_name", "position_id", "photo_url").
			WhereIn("id", supIDs).
			Where("tenant_id", tenantID).
			All()

		posIDMap := make(map[string]string)
		for _, r := range supRows {
			if pid := r["position_id"].String(); pid != "" {
				posIDMap[pid] = ""
			}
		}
		if len(posIDMap) > 0 {
			var pids []string
			for pid := range posIDMap {
				pids = append(pids, pid)
			}
			posRows, _ := dbkit.Model(ctx, "tbl_position").
				Fields("id", "name").
				WhereIn("id", pids).
				Where("tenant_id", tenantID).
				All()
			for _, pr := range posRows {
				posIDMap[pr["id"].String()] = pr["name"].String()
			}
		}

		for _, r := range supRows {
			id := r["id"].String()
			posTitle := posIDMap[r["position_id"].String()]
			supervisorBriefMap[id] = &v1.OrgChartSupervisorBrief{
				ID:        id,
				EmpCode:   r["emp_code"].String(),
				FirstName: r["first_name"].String(),
				LastName:  r["last_name"].String(),
				JobTitle:  posTitle,
				PhotoURL:  r["photo_url"].String(),
			}
		}
	}

	// 5. Group lines by department ID
	linesByDept := make(map[string][]v1.OrgChartLineNode)
	for _, r := range lineRows {
		deptID := r["department_id"].String()
		supID := r["supervisor_employee_id"].String()
		linesByDept[deptID] = append(linesByDept[deptID], v1.OrgChartLineNode{
			ID:             r["id"].String(),
			Code:           r["code"].String(),
			Name:           r["name"].String(),
			Section:        r["section"].String(),
			DisplayOrderNo: r["display_order_no"].Int(),
			IsActive:       r["is_active"].Bool(),
			Supervisor:     supervisorBriefMap[supID],
		})
	}

	// 6. Build department nodes hierarchy per plant
	type rawDept struct {
		id                  string
		code                string
		name                string
		plantID             string
		parentDepartmentID  string
		authorizedHeadcount int
		displayOrderNo      int
		isActive            bool
		supervisorID        string
	}
	var rawDepts []rawDept
	for _, r := range deptRows {
		rawDepts = append(rawDepts, rawDept{
			id:                  r["id"].String(),
			code:                r["code"].String(),
			name:                r["name"].String(),
			plantID:             r["plant_id"].String(),
			parentDepartmentID:  r["parent_department_id"].String(),
			authorizedHeadcount: r["authorized_headcount"].Int(),
			displayOrderNo:      r["display_order_no"].Int(),
			isActive:            r["is_active"].Bool(),
			supervisorID:        r["supervisor_employee_id"].String(),
		})
	}

	var buildDeptTree func(plantID, parentID string) []v1.OrgChartDepartmentNode
	buildDeptTree = func(plantID, parentID string) []v1.OrgChartDepartmentNode {
		var list []v1.OrgChartDepartmentNode
		for _, d := range rawDepts {
			if d.plantID == plantID && d.parentDepartmentID == parentID {
				children := buildDeptTree(plantID, d.id)
				lines := linesByDept[d.id]
				if lines == nil {
					lines = []v1.OrgChartLineNode{}
				}
				if children == nil {
					children = []v1.OrgChartDepartmentNode{}
				}
				list = append(list, v1.OrgChartDepartmentNode{
					ID:                  d.id,
					Code:                d.code,
					Name:                d.name,
					PlantID:             d.plantID,
					ParentDepartmentID:  d.parentDepartmentID,
					AuthorizedHeadcount: d.authorizedHeadcount,
					DisplayOrderNo:      d.displayOrderNo,
					IsActive:            d.isActive,
					Supervisor:          supervisorBriefMap[d.supervisorID],
					Lines:               lines,
					Children:            children,
				})
			}
		}
		return list
	}

	// 7. Assemble plants with their departments
	var plantNodes []v1.OrgChartPlantNode
	for _, p := range plantRows {
		plantID := p["id"].String()
		supID := p["supervisor_employee_id"].String()
		depts := buildDeptTree(plantID, "")
		if depts == nil {
			depts = []v1.OrgChartDepartmentNode{}
		}
		plantNodes = append(plantNodes, v1.OrgChartPlantNode{
			ID:          plantID,
			Code:        p["code"].String(),
			Name:        p["name"].String(),
			Address:     p["address"].String(),
			Timezone:    p["timezone"].String(),
			IsActive:    p["is_active"].Bool(),
			Supervisor:  supervisorBriefMap[supID],
			Departments: depts,
		})
	}

	return &v1.OrgChartRes{Data: plantNodes}, nil
}

func (s *orgStructureService) AssignPlantSupervisor(ctx context.Context, req *v1.PlantSupervisorPatchReq) (*v1.PlantSupervisorPatchRes, error) {
	tenantID := reqctx.TenantID(ctx)

	plantRecord, err := resolvePlant(ctx, tenantID, req.ID)
	if err != nil {
		return nil, apierr.NotFound("plant not found")
	}
	realPlantID := plantRecord["id"].String()

	var supEmployeeID interface{} = nil
	if req.EmployeeID != nil && *req.EmployeeID != "" {
		empID := *req.EmployeeID
		emp, err := dbkit.Model(ctx, "employees").Where("id", empID).Where("tenant_id", tenantID).One()
		if err != nil || emp.IsEmpty() {
			return nil, apierr.NotFound("employee not found")
		}
		supEmployeeID = empID
	}

	_, err = dbkit.Model(ctx, "plants").
		Where("id", realPlantID).
		Where("tenant_id", tenantID).
		Data(g.Map{"supervisor_employee_id": supEmployeeID}).
		Update()
	if err != nil {
		return nil, fmt.Errorf("assign plant supervisor: %w", err)
	}

	var brief *v1.OrgChartSupervisorBrief
	if supEmployeeID != nil {
		brief, _ = s.getSupervisorBrief(ctx, tenantID, supEmployeeID.(string))
	}

	return &v1.PlantSupervisorPatchRes{ID: realPlantID, Supervisor: brief}, nil
}

func (s *orgStructureService) AssignDepartmentSupervisor(ctx context.Context, req *v1.DepartmentSupervisorPatchReq) (*v1.DepartmentSupervisorPatchRes, error) {
	tenantID := reqctx.TenantID(ctx)

	dept, err := dbkit.Model(ctx, "departments").Where("id", req.DepartmentID).Where("tenant_id", tenantID).One()
	if err != nil || dept.IsEmpty() {
		return nil, apierr.NotFound("department not found")
	}

	var supEmployeeID interface{} = nil
	if req.EmployeeID != nil && *req.EmployeeID != "" {
		empID := *req.EmployeeID
		emp, err := dbkit.Model(ctx, "employees").Where("id", empID).Where("tenant_id", tenantID).One()
		if err != nil || emp.IsEmpty() {
			return nil, apierr.NotFound("employee not found")
		}
		supEmployeeID = empID
	}

	_, err = dbkit.Model(ctx, "departments").
		Where("id", req.DepartmentID).
		Where("tenant_id", tenantID).
		Data(g.Map{"supervisor_employee_id": supEmployeeID}).
		Update()
	if err != nil {
		return nil, fmt.Errorf("assign department supervisor: %w", err)
	}

	var brief *v1.OrgChartSupervisorBrief
	if supEmployeeID != nil {
		brief, _ = s.getSupervisorBrief(ctx, tenantID, supEmployeeID.(string))
	}

	return &v1.DepartmentSupervisorPatchRes{ID: req.DepartmentID, Supervisor: brief}, nil
}

func (s *orgStructureService) AssignLineSupervisor(ctx context.Context, req *v1.ProductionLineSupervisorPatchReq) (*v1.ProductionLineSupervisorPatchRes, error) {
	tenantID := reqctx.TenantID(ctx)

	line, err := dbkit.Model(ctx, "production_lines").Where("id", req.LineID).Where("tenant_id", tenantID).One()
	if err != nil || line.IsEmpty() {
		return nil, apierr.NotFound("production line not found")
	}

	var supEmployeeID interface{} = nil
	if req.EmployeeID != nil && *req.EmployeeID != "" {
		empID := *req.EmployeeID
		emp, err := dbkit.Model(ctx, "employees").Where("id", empID).Where("tenant_id", tenantID).One()
		if err != nil || emp.IsEmpty() {
			return nil, apierr.NotFound("employee not found")
		}
		supEmployeeID = empID
	}

	_, err = dbkit.Model(ctx, "production_lines").
		Where("id", req.LineID).
		Where("tenant_id", tenantID).
		Data(g.Map{"supervisor_employee_id": supEmployeeID}).
		Update()
	if err != nil {
		return nil, fmt.Errorf("assign production line supervisor: %w", err)
	}

	var brief *v1.OrgChartSupervisorBrief
	if supEmployeeID != nil {
		brief, _ = s.getSupervisorBrief(ctx, tenantID, supEmployeeID.(string))
	}

	return &v1.ProductionLineSupervisorPatchRes{ID: req.LineID, Supervisor: brief}, nil
}
