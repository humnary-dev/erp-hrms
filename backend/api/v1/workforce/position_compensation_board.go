package workforce

import "github.com/gogf/gf/v2/frame/g"

// --- GET /position-compensation ---

type PositionCompensationBoardListReq struct {
	g.Meta `path:"/position-compensation" method:"get" tags:"Position & Compensation" summary:"Cross-employee position & compensation board with period and master-data filters"`
	ListQuery
	PositionID          string `json:"position_id" in:"query"`
	GradeID             string `json:"grade_id" in:"query"`
	SkillID             string `json:"skill_id" in:"query"`
	EffectiveDateFrom   string `json:"effective_date_from" in:"query"`
	EffectiveDateTo     string `json:"effective_date_to" in:"query"`
	CurrentOnly         bool   `json:"current_only" in:"query" dc:"when true (default when no date range), list only open position_history rows (valid_to IS NULL)"`
}

type PositionCompensationBoardListItem struct {
	ID                       string    `json:"id"`
	EmployeeID               string    `json:"employee_id"`
	EmpCode                  string    `json:"emp_code"`
	FullName                 string    `json:"full_name"`
	PreferredName            string    `json:"preferred_name,omitempty"`
	EmployeeStatus           string    `json:"employee_status"`
	Department               *RefBrief `json:"department,omitempty"`
	Plant                    *RefBrief `json:"plant,omitempty"`
	ValidFrom                string    `json:"valid_from"`
	ValidTo                  string    `json:"valid_to,omitempty"`
	Position                 *RefBrief `json:"position,omitempty"`
	Grade                    *RefBrief `json:"grade,omitempty"`
	Skill                    *RefBrief `json:"skill,omitempty"`
	BasicWageMonthly         float64   `json:"basic_wage_monthly"`
	OvertimeBasicWageMonthly float64   `json:"overtime_basic_wage_monthly"`
	PositionBonus            float64   `json:"position_bonus,omitempty"`
	SkillBonus               float64   `json:"skill_bonus,omitempty"`
	Currency                 string    `json:"currency,omitempty"`
	ChangeReason             string    `json:"change_reason"`
	IsCurrent                bool      `json:"is_current"`
}

type PositionCompensationBoardListRes struct {
	g.Meta `mime:"application/json"`
	Data   []PositionCompensationBoardListItem `json:"data"`
	Page   PageMeta                            `json:"meta"`
}

// --- POST /position-compensation/export ---

type PositionCompensationBoardExportReq struct {
	g.Meta            `path:"/position-compensation/export" method:"post" tags:"Position & Compensation" summary:"Export position & compensation board rows as CSV/Excel (reason required)"`
	ReasonCode        string   `json:"reason_code" v:"required"`
	EmployeeIDs       []string `json:"employee_ids" dc:"optional explicit employee IDs; when empty, current filters apply"`
	PositionID        string   `json:"position_id"`
	GradeID           string   `json:"grade_id"`
	SkillID           string   `json:"skill_id"`
	EffectiveDateFrom string   `json:"effective_date_from"`
	EffectiveDateTo   string   `json:"effective_date_to"`
	CurrentOnly       bool     `json:"current_only"`
	Format            string   `json:"format" v:"in:xlsx,csv" dc:"xlsx (default) or csv"`
}

type PositionCompensationBoardExportRes struct {
	g.Meta           `mime:"application/json"`
	URL              string `json:"url"`
	ExpiresInSeconds int    `json:"expires_in_seconds"`
	RowCount         int    `json:"row_count"`
}

// --- POST /position-compensation/report ---

type PositionCompensationBoardReportReq struct {
	g.Meta            `path:"/position-compensation/report" method:"post" tags:"Position & Compensation" summary:"Generate a printable PDF report of position & compensation board rows"`
	EmployeeIDs       []string `json:"employee_ids" dc:"optional explicit employee IDs; when empty, current filters apply"`
	PositionID        string   `json:"position_id"`
	GradeID           string   `json:"grade_id"`
	SkillID           string   `json:"skill_id"`
	EffectiveDateFrom string   `json:"effective_date_from"`
	EffectiveDateTo   string   `json:"effective_date_to"`
	CurrentOnly       bool     `json:"current_only"`
}

type PositionCompensationBoardReportRes struct {
	g.Meta           `mime:"application/json"`
	URL              string `json:"url"`
	ExpiresInSeconds int    `json:"expires_in_seconds"`
	RowCount         int    `json:"row_count"`
}
