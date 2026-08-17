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
	AuthorizedHeadcount int    `json:"authorized_headcount"`
	DisplayOrderNo      int    `json:"display_order_no"`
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
	AuthorizedHeadcount int    `json:"authorized_headcount"`
	DisplayOrderNo      int    `json:"display_order_no"`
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
	ID        string `json:"id"`
	Name      string `json:"name"`
	Code      string `json:"code"`
	Headcount int    `json:"headcount"`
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

type HeadcountReq struct {
	g.Meta `path:"/org/headcount" method:"get" tags:"Org Structure" summary:"Authorized vs. actual headcount by dept/plant"`
}

type HeadcountRow struct {
	Department          RefBrief `json:"department"`
	Plant               RefBrief `json:"plant"`
	AuthorizedHeadcount int      `json:"authorized_headcount"`
	ActualHeadcount     int      `json:"actual_headcount"`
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
	DisplayOrderNo int    `json:"display_order_no"`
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
	DisplayOrderNo *int    `json:"display_order_no"`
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
