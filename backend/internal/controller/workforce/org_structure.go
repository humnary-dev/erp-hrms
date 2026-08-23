package workforce

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type OrgStructureController struct{}

func NewOrgStructureController() *OrgStructureController {
	return &OrgStructureController{}
}

func (c *OrgStructureController) DepartmentTree(ctx context.Context, req *v1.DepartmentTreeReq) (*v1.DepartmentTreeRes, error) {
	return service.OrgStructure().DepartmentTree(ctx, req)
}

func (c *OrgStructureController) CreateDepartment(ctx context.Context, req *v1.DepartmentCreateReq) (*v1.DepartmentCreateRes, error) {
	return service.OrgStructure().CreateDepartment(ctx, req)
}

func (c *OrgStructureController) UpdateDepartment(ctx context.Context, req *v1.DepartmentUpdateReq) (*v1.DepartmentUpdateRes, error) {
	return service.OrgStructure().UpdateDepartment(ctx, req)
}

func (c *OrgStructureController) DeleteDepartment(ctx context.Context, req *v1.DepartmentDeleteReq) (*v1.DepartmentDeleteRes, error) {
	return service.OrgStructure().DeleteDepartment(ctx, req)
}

func (c *OrgStructureController) PlantList(ctx context.Context, req *v1.PlantListReq) (*v1.PlantListRes, error) {
	return service.OrgStructure().PlantList(ctx, req)
}

func (c *OrgStructureController) CostCenterList(ctx context.Context, req *v1.CostCenterListReq) (*v1.CostCenterListRes, error) {
	return service.OrgStructure().CostCenterList(ctx, req)
}

func (c *OrgStructureController) Headcount(ctx context.Context, req *v1.HeadcountReq) (*v1.HeadcountRes, error) {
	return service.OrgStructure().Headcount(ctx, req)
}

func (c *OrgStructureController) ProductionLineList(ctx context.Context, req *v1.ProductionLineListReq) (*v1.ProductionLineListRes, error) {
	return service.OrgStructure().ProductionLineList(ctx, req)
}

func (c *OrgStructureController) ProductionLineCreate(ctx context.Context, req *v1.ProductionLineCreateReq) (*v1.ProductionLineCreateRes, error) {
	return service.OrgStructure().ProductionLineCreate(ctx, req)
}

func (c *OrgStructureController) ProductionLinePatch(ctx context.Context, req *v1.ProductionLinePatchReq) (*v1.ProductionLinePatchRes, error) {
	return service.OrgStructure().ProductionLinePatch(ctx, req)
}

func (c *OrgStructureController) ProductionLineDelete(ctx context.Context, req *v1.ProductionLineDeleteReq) (*v1.ProductionLineDeleteRes, error) {
	return service.OrgStructure().ProductionLineDelete(ctx, req)
}

func (c *OrgStructureController) OrgChart(ctx context.Context, req *v1.OrgChartReq) (*v1.OrgChartRes, error) {
	return service.OrgStructure().OrgChart(ctx, req)
}

func (c *OrgStructureController) AssignPlantSupervisor(ctx context.Context, req *v1.PlantSupervisorPatchReq) (*v1.PlantSupervisorPatchRes, error) {
	return service.OrgStructure().AssignPlantSupervisor(ctx, req)
}

func (c *OrgStructureController) AssignDepartmentSupervisor(ctx context.Context, req *v1.DepartmentSupervisorPatchReq) (*v1.DepartmentSupervisorPatchRes, error) {
	return service.OrgStructure().AssignDepartmentSupervisor(ctx, req)
}

func (c *OrgStructureController) AssignLineSupervisor(ctx context.Context, req *v1.ProductionLineSupervisorPatchReq) (*v1.ProductionLineSupervisorPatchRes, error) {
	return service.OrgStructure().AssignLineSupervisor(ctx, req)
}

func (c *OrgStructureController) ShiftList(ctx context.Context, req *v1.ShiftListReq) (*v1.ShiftListRes, error) {
	return service.OrgStructure().ShiftList(ctx, req)
}

func (c *OrgStructureController) UserList(ctx context.Context, req *v1.UserListReq) (*v1.UserListRes, error) {
	return service.OrgStructure().UserList(ctx, req)
}

func (c *OrgStructureController) LocationList(ctx context.Context, req *v1.LocationListReq) (*v1.LocationListRes, error) {
	return service.OrgStructure().LocationList(ctx, req)
}

func (c *OrgStructureController) DepartmentShiftList(ctx context.Context, req *v1.DepartmentShiftListReq) (*v1.DepartmentShiftListRes, error) {
	return service.OrgStructure().DepartmentShiftList(ctx, req)
}
