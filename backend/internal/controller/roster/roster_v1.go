package roster

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/roster"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type ControllerV1 struct{}

func NewV1() *ControllerV1 {
	return &ControllerV1{}
}

// --- Shift Types ---
func (c *ControllerV1) ShiftTypeList(ctx context.Context, req *v1.ShiftTypeListReq) (*v1.ShiftTypeListRes, error) {
	return service.Roster().ShiftTypeList(ctx, req)
}

func (c *ControllerV1) ShiftTypeCreate(ctx context.Context, req *v1.ShiftTypeCreateReq) (*v1.ShiftTypeCreateRes, error) {
	return service.Roster().ShiftTypeCreate(ctx, req)
}

func (c *ControllerV1) ShiftTypePatch(ctx context.Context, req *v1.ShiftTypePatchReq) (*v1.ShiftTypePatchRes, error) {
	return service.Roster().ShiftTypePatch(ctx, req)
}

// --- Roster Grid & Entries ---
func (c *ControllerV1) RosterGrid(ctx context.Context, req *v1.RosterGridReq) (*v1.RosterGridRes, error) {
	return service.Roster().RosterGrid(ctx, req)
}

func (c *ControllerV1) SingleEmployeeRoster(ctx context.Context, req *v1.SingleEmployeeRosterReq) (*v1.SingleEmployeeRosterRes, error) {
	return service.Roster().SingleEmployeeRoster(ctx, req)
}

func (c *ControllerV1) RosterEntryCreate(ctx context.Context, req *v1.RosterEntryCreateReq) (*v1.RosterEntryCreateRes, error) {
	return service.Roster().RosterEntryCreate(ctx, req)
}

func (c *ControllerV1) RosterEntryPut(ctx context.Context, req *v1.RosterEntryPutReq) (*v1.RosterEntryPutRes, error) {
	return service.Roster().RosterEntryPut(ctx, req)
}

func (c *ControllerV1) RosterEntryDelete(ctx context.Context, req *v1.RosterEntryDeleteReq) (*v1.RosterEntryDeleteRes, error) {
	return service.Roster().RosterEntryDelete(ctx, req)
}

func (c *ControllerV1) RosterBulkAssign(ctx context.Context, req *v1.RosterBulkAssignReq) (*v1.RosterBulkAssignRes, error) {
	return service.Roster().RosterBulkAssign(ctx, req)
}

func (c *ControllerV1) RosterPublish(ctx context.Context, req *v1.RosterPublishReq) (*v1.RosterPublishRes, error) {
	return service.Roster().RosterPublish(ctx, req)
}

func (c *ControllerV1) RosterConflicts(ctx context.Context, req *v1.RosterConflictsReq) (*v1.RosterConflictsRes, error) {
	return service.Roster().RosterConflicts(ctx, req)
}

// --- Overtime Authorization ---
func (c *ControllerV1) OTRequestList(ctx context.Context, req *v1.OTRequestListReq) (*v1.OTRequestListRes, error) {
	return service.Roster().OTRequestList(ctx, req)
}

func (c *ControllerV1) OTAuthorize(ctx context.Context, req *v1.OTAuthorizeReq) (*v1.OTAuthorizeRes, error) {
	return service.Roster().OTAuthorize(ctx, req)
}

func (c *ControllerV1) OTReject(ctx context.Context, req *v1.OTRejectReq) (*v1.OTRejectRes, error) {
	return service.Roster().OTReject(ctx, req)
}

func (c *ControllerV1) OTUsageGet(ctx context.Context, req *v1.OTUsageGetReq) (*v1.OTUsageGetRes, error) {
	return service.Roster().OTUsageGet(ctx, req)
}

// --- Shift Swaps ---
func (c *ControllerV1) SwapList(ctx context.Context, req *v1.SwapListReq) (*v1.SwapListRes, error) {
	return service.Roster().SwapList(ctx, req)
}

func (c *ControllerV1) SwapCreate(ctx context.Context, req *v1.SwapCreateReq) (*v1.SwapCreateRes, error) {
	return service.Roster().SwapCreate(ctx, req)
}

func (c *ControllerV1) SwapAccept(ctx context.Context, req *v1.SwapAcceptReq) (*v1.SwapAcceptRes, error) {
	return service.Roster().SwapAccept(ctx, req)
}

func (c *ControllerV1) SwapApprove(ctx context.Context, req *v1.SwapApproveReq) (*v1.SwapApproveRes, error) {
	return service.Roster().SwapApprove(ctx, req)
}

func (c *ControllerV1) SwapReject(ctx context.Context, req *v1.SwapRejectReq) (*v1.SwapRejectRes, error) {
	return service.Roster().SwapReject(ctx, req)
}

// --- Holidays ---
func (c *ControllerV1) HolidayList(ctx context.Context, req *v1.HolidayListReq) (*v1.HolidayListRes, error) {
	return service.Roster().HolidayList(ctx, req)
}

func (c *ControllerV1) HolidayCreate(ctx context.Context, req *v1.HolidayCreateReq) (*v1.HolidayCreateRes, error) {
	return service.Roster().HolidayCreate(ctx, req)
}

func (c *ControllerV1) HolidayDelete(ctx context.Context, req *v1.HolidayDeleteReq) (*v1.HolidayDeleteRes, error) {
	return service.Roster().HolidayDelete(ctx, req)
}
