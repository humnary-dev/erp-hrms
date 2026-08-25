package roster

import (
	"github.com/gogf/gf/v2/frame/g"
)

// --- Shift Types Endpoints ---

type ShiftTypeListReq struct {
	g.Meta `path:"/shift-types" method:"get" tags:"Roster" summary:"List all active shift type definitions"`
}

type ShiftTypeItem struct {
	ID                     string  `json:"id"`
	ShiftID                string  `json:"shift_id"`
	Code                   string  `json:"code"`
	Name                   string  `json:"name"`
	OtherName              string  `json:"other_name,omitempty"`
	DayOfWeek              *int    `json:"day_of_week,omitempty"`
	StartTime              string  `json:"start_time,omitempty"`
	EndTime                string  `json:"end_time,omitempty"`
	NightShiftStart        string  `json:"night_shift_start,omitempty"`
	Overtime15xStart       string  `json:"overtime_1_5x_start,omitempty"`
	Overtime2xStart         string  `json:"overtime_2x_start,omitempty"`
	LateGraceMinutes       int     `json:"late_grace_minutes"`
	EarlyLeaveGraceMinutes int     `json:"early_leave_grace_minutes"`
	ShiftPremium           float64 `json:"shift_premium"`
	IsOTEligible           bool    `json:"is_ot_eligible"`
	ColorHex               string  `json:"color_hex"`
	IsActive               bool    `json:"is_active"`
}

type ShiftTypeListRes struct {
	g.Meta `mime:"application/json"`
	Data   []ShiftTypeItem `json:"data"`
}

type ShiftTypeCreateReq struct {
	g.Meta                 `path:"/shift-types" method:"post" tags:"Roster" summary:"Create shift type definition"`
	ShiftID                string   `json:"shift_id" v:"required"`
	Code                   string   `json:"code" v:"required|length:1,10"`
	Name                   string   `json:"name" v:"required|length:1,60"`
	OtherName              string   `json:"other_name"`
	DayOfWeek              *int     `json:"day_of_week" v:"between:0,6"`
	StartTime              string   `json:"start_time"`
	EndTime                string   `json:"end_time"`
	NightShiftStart        string   `json:"night_shift_start"`
	Overtime15xStart       string   `json:"overtime_1_5x_start"`
	Overtime2xStart         string   `json:"overtime_2x_start"`
	LateGraceMinutes       int      `json:"late_grace_minutes" v:"min:0"`
	EarlyLeaveGraceMinutes int      `json:"early_leave_grace_minutes" v:"min:0"`
	ShiftPremium           float64  `json:"shift_premium" v:"min:0"`
	IsOTEligible           bool     `json:"is_ot_eligible"`
	ColorHex               string   `json:"color_hex"`
}

type ShiftTypeCreateRes struct {
	ID string `json:"id"`
}

type ShiftTypePatchReq struct {
	g.Meta                 `path:"/shift-types/:id" method:"patch" tags:"Roster" summary:"Update shift type definition"`
	ID                     string   `json:"id" in:"path" v:"required"`
	Name                   *string  `json:"name"`
	OtherName              *string  `json:"other_name"`
	StartTime              *string  `json:"start_time"`
	EndTime                *string  `json:"end_time"`
	NightShiftStart        *string  `json:"night_shift_start"`
	Overtime15xStart       *string  `json:"overtime_1_5x_start"`
	Overtime2xStart         *string  `json:"overtime_2x_start"`
	LateGraceMinutes       *int     `json:"late_grace_minutes" v:"min:0"`
	EarlyLeaveGraceMinutes *int     `json:"early_leave_grace_minutes" v:"min:0"`
	ShiftPremium           *float64 `json:"shift_premium" v:"min:0"`
	IsOTEligible           *bool    `json:"is_ot_eligible"`
	ColorHex               *string  `json:"color_hex"`
	IsActive               *bool    `json:"is_active"`
}

type ShiftTypePatchRes struct {
	Success bool `json:"success"`
}

// --- Roster Grid Endpoints ---

type RosterGridReq struct {
	g.Meta       `path:"/roster" method:"get" tags:"Roster" summary:"Get roster grid for date range"`
	DepartmentID string `json:"department_id" in:"query"`
	PlantID      string `json:"plant_id" in:"query"`
	DateFrom     string `json:"date_from" in:"query" v:"required|date-format:Y-m-d"`
	DateTo       string `json:"date_to" in:"query" v:"required|date-format:Y-m-d"`
	ShiftType    string `json:"shift_type" in:"query"`
	Status       string `json:"status" in:"query" v:"in:DRAFT,PUBLISHED,LOCKED"`
	EmployeeID   string `json:"employee_id" in:"query"`
	Page         int    `json:"page" in:"query" d:"1"`
	PageSize     int    `json:"page_size" in:"query" d:"50"`
}

type DayShiftInfo struct {
	EntryID   string  `json:"entry_id,omitempty"`
	ShiftCode string  `json:"shift_code"`
	ShiftName string  `json:"shift_name"`
	ColorHex  string  `json:"color_hex"`
	Status    string  `json:"status"`
	OTHours   float64 `json:"ot_hours"`
	IsNight   bool    `json:"is_night"`
	IsOff     bool    `json:"is_off"`
}

type EmployeeRosterRow struct {
	EmployeeID    string                  `json:"employee_id"`
	EmpCode       string                  `json:"emp_code"`
	FullName      string                  `json:"full_name"`
	DepartmentName string                 `json:"department_name"`
	PositionName   string                 `json:"position_name"`
	Shifts        map[string]DayShiftInfo `json:"shifts"` // date "YYYY-MM-DD" -> shift info
	WeeklyOTUsed  float64                 `json:"weekly_ot_used"`
	MonthlyOTUsed float64                 `json:"monthly_ot_used"`
	ConstraintsOK bool                    `json:"constraints_ok"`
}

type RosterGridRes struct {
	g.Meta     `mime:"application/json"`
	DateFrom   string              `json:"date_from"`
	DateTo     string              `json:"date_to"`
	Employees  []EmployeeRosterRow `json:"employees"`
	TotalCount int                 `json:"total_count"`
	Page       int                 `json:"page"`
	PageSize   int                 `json:"page_size"`
}

type SingleEmployeeRosterReq struct {
	g.Meta     `path:"/roster/:employeeId" method:"get" tags:"Roster" summary:"Get single employee roster"`
	EmployeeID string `json:"employeeId" in:"path" v:"required"`
	DateFrom   string `json:"date_from" in:"query" v:"required|date-format:Y-m-d"`
	DateTo     string `json:"date_to" in:"query" v:"required|date-format:Y-m-d"`
}

type SingleEmployeeRosterRes struct {
	g.Meta   `mime:"application/json"`
	Employee EmployeeRosterRow `json:"employee"`
}

type RosterEntryCreateReq struct {
	g.Meta                   `path:"/roster/entries" method:"post" tags:"Roster" summary:"Create single roster entry"`
	EmployeeID               string  `json:"employee_id" v:"required"`
	ShiftDate                string  `json:"shift_date" v:"required|date-format:Y-m-d"`
	ShiftTypeID              string  `json:"shift_type_id" v:"required"`
	OTHours                  float64 `json:"ot_hours" v:"min:0"`
	OTReason                 string  `json:"ot_reason"`
	AllowNightStreakOverride bool    `json:"allow_night_streak_override"`
}

type RosterEntryCreateRes struct {
	ID string `json:"id"`
}

type RosterEntryPutReq struct {
	g.Meta                   `path:"/roster/entries/:id" method:"put" tags:"Roster" summary:"Update roster entry"`
	ID                       string  `json:"id" in:"path" v:"required"`
	ShiftTypeID              string  `json:"shift_type_id" v:"required"`
	OTHours                  float64 `json:"ot_hours" v:"min:0"`
	OTReason                 string  `json:"ot_reason"`
	AllowNightStreakOverride bool    `json:"allow_night_streak_override"`
}

type RosterEntryPutRes struct {
	Success bool `json:"success"`
}

type RosterEntryDeleteReq struct {
	g.Meta `path:"/roster/entries/:id" method:"delete" tags:"Roster" summary:"Delete draft roster entry"`
	ID     string `json:"id" in:"path" v:"required"`
}

type RosterEntryDeleteRes struct {
	Success bool `json:"success"`
}

type RosterBulkAssignReq struct {
	g.Meta                   `path:"/roster/bulk-assign" method:"post" tags:"Roster" summary:"Bulk assign shift pattern to employees"`
	EmployeeIDs              []string `json:"employee_ids" v:"required"`
	DateFrom                 string   `json:"date_from" v:"required|date-format:Y-m-d"`
	DateTo                   string   `json:"date_to" v:"required|date-format:Y-m-d"`
	ShiftTypeID              string   `json:"shift_type_id" v:"required"`
	OffDayOfWeek             *int     `json:"off_day_of_week" v:"between:0,6"` // e.g. 0=Sunday
	AlternateShiftTypeID     string   `json:"alternate_shift_type_id"`         // auto-jump on weekend/holiday
	AllowNightStreakOverride bool     `json:"allow_night_streak_override"`
}

type RosterBulkAssignRes struct {
	CreatedCount int `json:"created_count"`
	UpdatedCount int `json:"updated_count"`
}

type RosterPublishReq struct {
	g.Meta       `path:"/roster/publish" method:"post" tags:"Roster" summary:"Publish draft roster entries for a date range"`
	DepartmentID string   `json:"department_id"`
	PlantID      string   `json:"plant_id"`
	EmployeeIDs  []string `json:"employee_ids"`
	DateFrom     string   `json:"date_from" v:"required|date-format:Y-m-d"`
	DateTo       string   `json:"date_to" v:"required|date-format:Y-m-d"`
}

type RosterPublishRes struct {
	PublishedCount int `json:"published_count"`
}

type RosterConflictsReq struct {
	g.Meta       `path:"/roster/conflicts" method:"get" tags:"Roster" summary:"List constraint violations and understaffed shifts"`
	DepartmentID string `json:"department_id" in:"query"`
	PlantID      string `json:"plant_id" in:"query"`
	DateFrom     string `json:"date_from" in:"query" v:"required|date-format:Y-m-d"`
	DateTo       string `json:"date_to" in:"query" v:"required|date-format:Y-m-d"`
}

type ConflictItem struct {
	Type        string `json:"type"` // "CBA_VIOLATION", "UNDERSTAFFED", "UNASSIGNED"
	EmployeeID  string `json:"employee_id,omitempty"`
	EmpCode     string `json:"emp_code,omitempty"`
	FullName    string `json:"full_name,omitempty"`
	Date        string `json:"date"`
	RuleCode    string `json:"rule_code,omitempty"`
	Severity    string `json:"severity"`
	Description string `json:"description"`
}

type RosterConflictsRes struct {
	g.Meta    `mime:"application/json"`
	Conflicts []ConflictItem `json:"conflicts"`
}

// --- Overtime Authorization Queue Endpoints ---

type OTRequestListReq struct {
	g.Meta   `path:"/ot/requests" method:"get" tags:"Roster" summary:"List pending OT authorization requests"`
	Status   string `json:"status" in:"query" d:"PENDING" v:"in:PENDING,AUTHORIZED,REJECTED"`
	PlantID  string `json:"plant_id" in:"query"`
	DateFrom string `json:"date_from" in:"query"`
	DateTo   string `json:"date_to" in:"query"`
}

type OTRequestItem struct {
	EntryID        string  `json:"entry_id"`
	EmployeeID     string  `json:"employee_id"`
	EmpCode        string  `json:"emp_code"`
	FullName       string  `json:"full_name"`
	DepartmentName string  `json:"department_name"`
	ShiftDate      string  `json:"shift_date"`
	ShiftCode      string  `json:"shift_code"`
	OTHours        float64 `json:"ot_hours"`
	OTReason       string  `json:"ot_reason"`
	WeeklyOTUsed   float64 `json:"weekly_ot_used"`
	MonthlyOTUsed  float64 `json:"monthly_ot_used"`
	Status         string  `json:"status"`
}

type OTRequestListRes struct {
	g.Meta `mime:"application/json"`
	Data   []OTRequestItem `json:"data"`
}

type OTAuthorizeReq struct {
	g.Meta  `path:"/ot/requests/:id/authorize" method:"post" tags:"Roster" summary:"Authorize overtime request"`
	ID      string   `json:"id" in:"path" v:"required"`
	OTHours *float64 `json:"ot_hours" v:"min:0"` // optional adjustment
	Reason  string   `json:"reason"`
}

type OTAuthorizeRes struct {
	Success bool `json:"success"`
}

type OTRejectReq struct {
	g.Meta `path:"/ot/requests/:id/reject" method:"post" tags:"Roster" summary:"Reject overtime request"`
	ID     string `json:"id" in:"path" v:"required"`
	Reason string `json:"reason" v:"required"`
}

type OTRejectRes struct {
	Success bool `json:"success"`
}

type OTUsageGetReq struct {
	g.Meta     `path:"/ot/usage/:employeeId" method:"get" tags:"Roster" summary:"Get employee OT usage summary"`
	EmployeeID string `json:"employeeId" in:"path" v:"required"`
	Date       string `json:"date" in:"query"` // defaults to today
}

type OTUsageGetRes struct {
	g.Meta        `mime:"application/json"`
	EmployeeID    string  `json:"employee_id"`
	WeeklyOTHours float64 `json:"weekly_ot_hours"`
	MonthlyOTHours float64 `json:"monthly_ot_hours"`
	WeeklyOTCap   float64 `json:"weekly_ot_cap"`   // 8.0
	MonthlyOTCap  float64 `json:"monthly_ot_cap"`  // 24.0
}

// --- Shift Swap Endpoints ---

type SwapListReq struct {
	g.Meta `path:"/swaps" method:"get" tags:"Roster" summary:"List shift swap requests"`
	Status string `json:"status" in:"query" v:"in:PENDING,ACCEPTED,REJECTED,CANCELLED,APPROVED"`
}

type SwapItem struct {
	ID                string `json:"id"`
	RequesterID       string `json:"requester_id"`
	RequesterName     string `json:"requester_name"`
	TargetID          string `json:"target_id,omitempty"`
	TargetName        string `json:"target_name,omitempty"`
	RequesterDate     string `json:"requester_date"`
	TargetDate        string `json:"target_date"`
	RequesterShiftID  string `json:"requester_shift_id"`
	RequesterShiftCode string `json:"requester_shift_code"`
	TargetShiftID     string `json:"target_shift_id"`
	TargetShiftCode   string `json:"target_shift_code"`
	Reason            string `json:"reason"`
	Status            string `json:"status"`
	CreatedAt         string `json:"created_at"`
}

type SwapListRes struct {
	g.Meta `mime:"application/json"`
	Data   []SwapItem `json:"data"`
}

type SwapCreateReq struct {
	g.Meta           `path:"/swaps" method:"post" tags:"Roster" summary:"Create shift swap request"`
	TargetID         string `json:"target_id"` // null for open swap
	RequesterDate    string `json:"requester_date" v:"required|date-format:Y-m-d"`
	TargetDate       string `json:"target_date" v:"required|date-format:Y-m-d"`
	RequesterShiftID string `json:"requester_shift_id" v:"required"`
	TargetShiftID    string `json:"target_shift_id" v:"required"`
	Reason           string `json:"reason"`
}

type SwapCreateRes struct {
	ID string `json:"id"`
}

type SwapAcceptReq struct {
	g.Meta `path:"/swaps/:id/accept" method:"post" tags:"Roster" summary:"Target employee accepts swap"`
	ID     string `json:"id" in:"path" v:"required"`
}

type SwapAcceptRes struct {
	Success bool `json:"success"`
}

type SwapApproveReq struct {
	g.Meta `path:"/swaps/:id/approve" method:"post" tags:"Roster" summary:"Supervisor approves swap"`
	ID     string `json:"id" in:"path" v:"required"`
}

type SwapApproveRes struct {
	Success bool `json:"success"`
}

type SwapRejectReq struct {
	g.Meta `path:"/swaps/:id/reject" method:"post" tags:"Roster" summary:"Reject swap request"`
	ID     string `json:"id" in:"path" v:"required"`
	Reason string `json:"reason" v:"required"`
}

type SwapRejectRes struct {
	Success bool `json:"success"`
}

// --- Holiday Calendar Endpoints ---

type HolidayListReq struct {
	g.Meta   `path:"/holidays" method:"get" tags:"Roster" summary:"List holidays for date range"`
	DateFrom string `json:"date_from" in:"query"`
	DateTo   string `json:"date_to" in:"query"`
}

type HolidayItem struct {
	ID           string   `json:"id"`
	HolidayFrom  string   `json:"holiday_from"`
	HolidayTo    string   `json:"holiday_to"`
	Name         string   `json:"name"`
	OtherName    string   `json:"other_name,omitempty"`
	HolidayType  string   `json:"holiday_type"`
	AppliesToAll bool     `json:"applies_to_all"`
	PlantIDs     []string `json:"plant_ids,omitempty"`
}

type HolidayListRes struct {
	g.Meta `mime:"application/json"`
	Data   []HolidayItem `json:"data"`
}

type HolidayCreateReq struct {
	g.Meta       `path:"/holidays" method:"post" tags:"Roster" summary:"Create holiday calendar entry"`
	HolidayFrom  string   `json:"holiday_from" v:"required|date-format:Y-m-d"`
	HolidayTo    string   `json:"holiday_to" v:"required|date-format:Y-m-d"`
	Name         string   `json:"name" v:"required|length:1,100"`
	OtherName    string   `json:"other_name"`
	HolidayType  string   `json:"holiday_type" v:"required|in:NATIONAL,COMPANY,OPTIONAL"`
	AppliesToAll bool     `json:"applies_to_all"`
	PlantIDs     []string `json:"plant_ids"`
}

type HolidayCreateRes struct {
	ID string `json:"id"`
}

type HolidayDeleteReq struct {
	g.Meta `path:"/holidays/:id" method:"delete" tags:"Roster" summary:"Delete holiday"`
	ID     string `json:"id" in:"path" v:"required"`
}

type HolidayDeleteRes struct {
	Success bool `json:"success"`
}
