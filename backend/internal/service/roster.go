package service

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/roster"
)

type IRoster interface {
	// Shift Types
	ShiftTypeList(ctx context.Context, req *v1.ShiftTypeListReq) (*v1.ShiftTypeListRes, error)
	ShiftTypeCreate(ctx context.Context, req *v1.ShiftTypeCreateReq) (*v1.ShiftTypeCreateRes, error)
	ShiftTypePatch(ctx context.Context, req *v1.ShiftTypePatchReq) (*v1.ShiftTypePatchRes, error)

	// Roster Entries & Grid
	RosterGrid(ctx context.Context, req *v1.RosterGridReq) (*v1.RosterGridRes, error)
	SingleEmployeeRoster(ctx context.Context, req *v1.SingleEmployeeRosterReq) (*v1.SingleEmployeeRosterRes, error)
	RosterEntryCreate(ctx context.Context, req *v1.RosterEntryCreateReq) (*v1.RosterEntryCreateRes, error)
	RosterEntryPut(ctx context.Context, req *v1.RosterEntryPutReq) (*v1.RosterEntryPutRes, error)
	RosterEntryDelete(ctx context.Context, req *v1.RosterEntryDeleteReq) (*v1.RosterEntryDeleteRes, error)
	RosterBulkAssign(ctx context.Context, req *v1.RosterBulkAssignReq) (*v1.RosterBulkAssignRes, error)
	RosterPublish(ctx context.Context, req *v1.RosterPublishReq) (*v1.RosterPublishRes, error)
	RosterConflicts(ctx context.Context, req *v1.RosterConflictsReq) (*v1.RosterConflictsRes, error)

	// Overtime Authorization
	OTRequestList(ctx context.Context, req *v1.OTRequestListReq) (*v1.OTRequestListRes, error)
	OTAuthorize(ctx context.Context, req *v1.OTAuthorizeReq) (*v1.OTAuthorizeRes, error)
	OTReject(ctx context.Context, req *v1.OTRejectReq) (*v1.OTRejectRes, error)
	OTUsageGet(ctx context.Context, req *v1.OTUsageGetReq) (*v1.OTUsageGetRes, error)

	// Shift Swaps
	SwapList(ctx context.Context, req *v1.SwapListReq) (*v1.SwapListRes, error)
	SwapCreate(ctx context.Context, req *v1.SwapCreateReq) (*v1.SwapCreateRes, error)
	SwapAccept(ctx context.Context, req *v1.SwapAcceptReq) (*v1.SwapAcceptRes, error)
	SwapApprove(ctx context.Context, req *v1.SwapApproveReq) (*v1.SwapApproveRes, error)
	SwapReject(ctx context.Context, req *v1.SwapRejectReq) (*v1.SwapRejectRes, error)

	// Holidays
	HolidayList(ctx context.Context, req *v1.HolidayListReq) (*v1.HolidayListRes, error)
	HolidayCreate(ctx context.Context, req *v1.HolidayCreateReq) (*v1.HolidayCreateRes, error)
	HolidayDelete(ctx context.Context, req *v1.HolidayDeleteReq) (*v1.HolidayDeleteRes, error)
}

var localRoster IRoster

func Roster() IRoster {
	if localRoster == nil {
		panic("IRoster implementation not registered — missing blank import of internal/logic/roster?")
	}
	return localRoster
}

func RegisterRoster(i IRoster) {
	localRoster = i
}
