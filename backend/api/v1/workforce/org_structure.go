package workforce

import "github.com/gogf/gf/v2/frame/g"

type DepartmentTreeReq struct {
	g.Meta `path:"/org/departments" method:"get" tags:"Org Structure" summary:"Department tree"`
}

type DepartmentTreeNode struct {
	ID                  string               `json:"id"`
	Name                string               `json:"name"`
	Code                string               `json:"code"`
	PlantID             string               `json:"plant_id"`
	Plant               *RefBrief            `json:"plant,omitempty"`
	ParentDepartmentID  string               `json:"parent_department_id,omitempty"`
	AuthorizedHeadcount int                  `json:"authorized_headcount,omitempty"`
	DisplayOrderNo      int                  `json:"display_order_no"`
	IsActive            bool                 `json:"is_active"`
	Children            []DepartmentTreeNode `json:"children,omitempty"`
}

type DepartmentTreeRes struct {
	g.Meta `mime:"application/json"`
	Data   []DepartmentTreeNode `json:"data"`
}

// DepartmentCreateReq/DepartmentUpdateReq take plant_id — a reference to an existing plants row —
// rather than a plant name. Departments must attach to a plant that already exists; the client is
// expected to source plant_id from GET /org/plants (a selection), never let the user type a plant
// name that the backend would have to fuzzy-match or silently create.
type DepartmentCreateReq struct {
	g.Meta              `path:"/org/departments" method:"post" tags:"Org Structure" summary:"Create department"`
	Code                string `json:"code" v:"required"`
	Name                string `json:"name" v:"required"`
	PlantID             string `json:"plant_id" v:"required"`
	ParentDepartmentID  string `json:"parent_department_id"`
	AuthorizedHeadcount int    `json:"authorized_headcount" v:"min:0"`
	DisplayOrderNo      int    `json:"display_order_no" v:"min:0"`
	IsActive            bool   `json:"is_active"`
}

type DepartmentCreateRes struct {
	g.Meta `mime:"application/json"`
	ID     string `json:"id"`
}

type DepartmentUpdateReq struct {
	g.Meta              `path:"/org/departments/:id" method:"patch" tags:"Org Structure" summary:"Update department"`
	DepartmentID        string `json:"id" v:"required"`
	Code                string `json:"code" v:"required"`
	Name                string `json:"name" v:"required"`
	PlantID             string `json:"plant_id" v:"required"`
	ParentDepartmentID  string `json:"parent_department_id"`
	AuthorizedHeadcount int    `json:"authorized_headcount" v:"min:0"`
	DisplayOrderNo      int    `json:"display_order_no" v:"min:0"`
	IsActive            bool   `json:"is_active"`
}

type DepartmentUpdateRes struct {
	g.Meta `mime:"application/json"`
	ID     string `json:"id"`
}

type DepartmentDeleteReq struct {
	g.Meta `path:"/org/departments/:id" method:"delete" tags:"Org Structure" summary:"Delete department"`
	ID     string `json:"id" v:"required"`
}

type DepartmentDeleteRes struct {
	g.Meta `mime:"application/json"`
	ID     string `json:"id"`
}

type PlantListReq struct {
	g.Meta `path:"/org/plants" method:"get" tags:"Org Structure" summary:"Plant list with headcount"`
}

type PlantListItem struct {
	ID                   string `json:"id"`
	Name                 string `json:"name"`
	Code                 string `json:"code"`
	Headcount            int    `json:"headcount"`
	AuthorizedHeadcount  int    `json:"authorized_headcount"` // plant-level target capacity (top-down), 0 = not set
}

type PlantListRes struct {
	g.Meta `mime:"application/json"`
	Data   []PlantListItem `json:"data"`
}

type CostCenterListReq struct {
	g.Meta `path:"/org/cost-centers" method:"get" tags:"Org Structure" summary:"Cost center list"`
}

type CostCenterListItem struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	Code string `json:"code"`
}

type CostCenterListRes struct {
	g.Meta `mime:"application/json"`
	Data   []CostCenterListItem `json:"data"`
}

// --- GET /shifts — Core-Shared Master "Master Shifts" ---

type ShiftListReq struct {
	g.Meta `path:"/shifts" method:"get" tags:"Org Structure" summary:"Master shift list"`
}

type ShiftListItem struct {
	ID                 string  `json:"id"`
	Name               string  `json:"name"`
	Code               string  `json:"code,omitempty"`
	WorkingDayPerMonth int     `json:"working_day_per_month"`
	WorkingHourPerDay  float64 `json:"working_hour_per_day"`
	OffDay             int     `json:"off_day"`
	IsActive           bool    `json:"is_active"`
}

type ShiftListRes struct {
	g.Meta `mime:"application/json"`
	Data   []ShiftListItem `json:"data"`
}

// --- GET /users — Core-Shared Master "Users & Accounts" ---

type UserListReq struct {
	g.Meta `path:"/users" method:"get" tags:"Org Structure" summary:"Tenant user account directory"`
}

type UserListItem struct {
	ID          string `json:"id"`
	Email       string `json:"email"`
	FullName    string `json:"full_name"`
	Role        string `json:"role"`
	IsActive    bool   `json:"is_active"`
	MfaEnabled  bool   `json:"mfa_enabled"`
	LastLoginAt string `json:"last_login_at,omitempty"`
}

type UserListRes struct {
	g.Meta `mime:"application/json"`
	Data   []UserListItem `json:"data"`
}

// --- GET /org/locations — Core-Shared Master "Locations & Facilities" ---

type LocationListReq struct {
	g.Meta `path:"/org/locations" method:"get" tags:"Org Structure" summary:"Location/facility list"`
}

type LocationListItem struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	City     string `json:"city,omitempty"`
	Country  string `json:"country,omitempty"`
	Address  string `json:"address,omitempty"`
	IsActive bool   `json:"is_active"`
}

type LocationListRes struct {
	g.Meta `mime:"application/json"`
	Data   []LocationListItem `json:"data"`
}

// --- GET /org/department-shifts — Core-Shared Master "Department Shift Mappings" ---

type DepartmentShiftListReq struct {
	g.Meta `path:"/org/department-shifts" method:"get" tags:"Org Structure" summary:"Department-to-shift assignment list"`
}

type DepartmentShiftListItem struct {
	ID            string   `json:"id"`
	Department    RefBrief `json:"department"`
	Shift         RefBrief `json:"shift"`
	ActiveWorkers int      `json:"active_workers"`
	IsActive      bool     `json:"is_active"`
}

type DepartmentShiftListRes struct {
	g.Meta `mime:"application/json"`
	Data   []DepartmentShiftListItem `json:"data"`
}

type HeadcountReq struct {
	g.Meta `path:"/org/headcount" method:"get" tags:"Org Structure" summary:"Authorized vs. actual headcount by dept/plant"`
}

type HeadcountRow struct {
	Department          RefBrief           `json:"department"`
	Plant               RefBrief           `json:"plant"`
	AuthorizedHeadcount int                `json:"authorized_headcount"`
	ActualHeadcount     int                `json:"actual_headcount"`
	Lines               []LineHeadcountRow `json:"lines"`
}

// LineHeadcountRow is the department/line treeview's leaf-node data (see
// todos/MOD-01/Employee_List_Status_Filters_Department_Line_Treeview_backend_frontend.md's Macro
// Task 4) — nested under its owning department's HeadcountRow rather than a separate top-level
// list, since production_lines.department_id already makes every line a child of exactly one
// department and the treeview wants a single call to build the whole nested structure from.
type LineHeadcountRow struct {
	Line            RefBrief `json:"line"`
	ActualHeadcount int      `json:"actual_headcount"`
}

type HeadcountRes struct {
	g.Meta `mime:"application/json"`
	Data   []HeadcountRow `json:"data"`
}

type ProductionLineListReq struct {
	g.Meta       `path:"/org/lines" method:"get" tags:"Org Structure" summary:"Production line list"`
	PlantID      string `json:"plant_id" p:"plant_id"`
	DepartmentID string `json:"department_id" p:"department_id"`
}

type ProductionLineListItem struct {
	ID             string    `json:"id"`
	Code           string    `json:"code"`
	Name           string    `json:"name"`
	Section        string    `json:"section,omitempty"`
	PlantID        string    `json:"plant_id"`
	Plant          *RefBrief `json:"plant,omitempty"`
	DepartmentID   string    `json:"department_id"`
	Department     *RefBrief `json:"department,omitempty"`
	DisplayOrderNo int       `json:"display_order_no"`
	IsActive       bool      `json:"is_active"`
}

type ProductionLineListRes struct {
	g.Meta `mime:"application/json"`
	Data   []ProductionLineListItem `json:"data"`
}

type ProductionLineCreateReq struct {
	g.Meta         `path:"/org/lines" method:"post" tags:"Org Structure" summary:"Create production line"`
	Code           string `json:"code" v:"required"`
	Name           string `json:"name" v:"required"`
	PlantID        string `json:"plant_id" v:"required"`
	DepartmentID   string `json:"department_id" v:"required"`
	Section        string `json:"section"`
	DisplayOrderNo int    `json:"display_order_no" v:"min:0"`
	IsActive       bool   `json:"is_active"`
}

type ProductionLineCreateRes struct {
	g.Meta `mime:"application/json"`
	ID     string `json:"id"`
}

type ProductionLinePatchReq struct {
	g.Meta         `path:"/org/lines/:id" method:"patch" tags:"Org Structure" summary:"Update production line"`
	ID             string  `json:"id" v:"required"`
	Code           *string `json:"code"`
	Name           *string `json:"name"`
	PlantID        *string `json:"plant_id"`
	DepartmentID   *string `json:"department_id"`
	Section        *string `json:"section"`
	DisplayOrderNo *int    `json:"display_order_no" v:"min:0"`
	IsActive       *bool   `json:"is_active"`
}

type ProductionLinePatchRes struct {
	g.Meta `mime:"application/json"`
	ID     string `json:"id"`
}

type ProductionLineDeleteReq struct {
	g.Meta `path:"/org/lines/:id" method:"delete" tags:"Org Structure" summary:"Delete production line"`
	ID     string `json:"id" v:"required"`
}

type ProductionLineDeleteRes struct {
	g.Meta `mime:"application/json"`
	ID     string `json:"id"`
}

// --- Org Chart & Unit Supervisor Assignment ---

type OrgChartSupervisorBrief struct {
	ID        string `json:"id"`
	EmpCode   string `json:"emp_code"`
	FirstName string `json:"first_name"`
	LastName  string `json:"last_name"`
	JobTitle  string `json:"job_title,omitempty"`
	PhotoURL  string `json:"photo_url,omitempty"`
}

type OrgChartLineNode struct {
	ID             string                   `json:"id"`
	Code           string                   `json:"code"`
	Name           string                   `json:"name"`
	Section        string                   `json:"section,omitempty"`
	DisplayOrderNo int                      `json:"display_order_no"`
	IsActive       bool                     `json:"is_active"`
	Supervisor     *OrgChartSupervisorBrief `json:"supervisor,omitempty"`
}

type OrgChartDepartmentNode struct {
	ID                  string                   `json:"id"`
	Code                string                   `json:"code"`
	Name                string                   `json:"name"`
	PlantID             string                   `json:"plant_id"`
	ParentDepartmentID  string                   `json:"parent_department_id,omitempty"`
	AuthorizedHeadcount int                      `json:"authorized_headcount,omitempty"`
	DisplayOrderNo      int                      `json:"display_order_no"`
	IsActive            bool                     `json:"is_active"`
	Supervisor          *OrgChartSupervisorBrief `json:"supervisor,omitempty"`
	Lines               []OrgChartLineNode       `json:"lines,omitempty"`
	Children            []OrgChartDepartmentNode `json:"children,omitempty"`
}

type OrgChartPlantNode struct {
	ID          string                   `json:"id"`
	Code        string                   `json:"code"`
	Name        string                   `json:"name"`
	Address     string                   `json:"address,omitempty"`
	Timezone    string                   `json:"timezone,omitempty"`
	IsActive    bool                     `json:"is_active"`
	Supervisor  *OrgChartSupervisorBrief `json:"supervisor,omitempty"`
	Departments []OrgChartDepartmentNode `json:"departments,omitempty"`
}

type OrgChartReq struct {
	g.Meta `path:"/org/chart" method:"get" tags:"Org Structure" summary:"Nested organization chart hierarchy with supervisors"`
}

type OrgChartRes struct {
	g.Meta `mime:"application/json"`
	Data   []OrgChartPlantNode `json:"data"`
}

type PlantSupervisorPatchReq struct {
	g.Meta     `path:"/org/plants/:id/supervisor" method:"patch" tags:"Org Structure" summary:"Assign or clear plant supervisor"`
	ID         string  `json:"id" v:"required"`
	EmployeeID *string `json:"employee_id"`
}

type PlantSupervisorPatchRes struct {
	g.Meta     `mime:"application/json"`
	ID         string                   `json:"id"`
	Supervisor *OrgChartSupervisorBrief `json:"supervisor,omitempty"`
}

type DepartmentSupervisorPatchReq struct {
	g.Meta       `path:"/org/departments/:id/supervisor" method:"patch" tags:"Org Structure" summary:"Assign or clear department supervisor"`
	DepartmentID string  `json:"id" v:"required"`
	EmployeeID   *string `json:"employee_id"`
}

type DepartmentSupervisorPatchRes struct {
	g.Meta     `mime:"application/json"`
	ID         string                   `json:"id"`
	Supervisor *OrgChartSupervisorBrief `json:"supervisor,omitempty"`
}

type ProductionLineSupervisorPatchReq struct {
	g.Meta     `path:"/org/lines/:id/supervisor" method:"patch" tags:"Org Structure" summary:"Assign or clear production line supervisor"`
	LineID     string  `json:"id" v:"required"`
	EmployeeID *string `json:"employee_id"`
}

type ProductionLineSupervisorPatchRes struct {
	g.Meta     `mime:"application/json"`
	ID         string                   `json:"id"`
	Supervisor *OrgChartSupervisorBrief `json:"supervisor,omitempty"`
}
