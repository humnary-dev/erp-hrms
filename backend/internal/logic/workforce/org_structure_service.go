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
			rowsOut = append(rowsOut, v1.HeadcountRow{
				Department:          v1.RefBrief{ID: d["id"].String(), Name: d["name"].String(), Code: d["code"].String()},
				Plant:               plantRef,
				AuthorizedHeadcount: d["authorized_headcount"].Int(),
				ActualHeadcount:     actual,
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
