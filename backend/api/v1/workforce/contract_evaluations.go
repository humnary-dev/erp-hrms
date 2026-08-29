package workforce

import "github.com/gogf/gf/v2/frame/g"

// ----------------------------------------------------------------------------
// 1. Next Contract Suggestion (Live preview from stage setting engine)
// ----------------------------------------------------------------------------

type ContractNextSuggestionReq struct {
	g.Meta `path:"/employees/:id/contracts/next" method:"get" tags:"Contract Lifecycle" summary:"Compute next contract suggestion"`
	ID     string `json:"id" v:"required"`
}

type ContractNextSuggestionRes struct {
	g.Meta                  `mime:"application/json"`
	EmployeeID              string    `json:"employee_id"`
	EmpCode                 string    `json:"emp_code"`
	FullName                string    `json:"full_name"`
	JoinDate                string    `json:"join_date"`
	CumulativeMonthsTenure  int       `json:"cumulative_months_tenure"`
	CurrentContractType     *RefBrief `json:"current_contract_type,omitempty"`
	CurrentContractFrom     string    `json:"current_contract_from"`
	CurrentContractTo       string    `json:"current_contract_to"`
	SuggestedContractType   *RefBrief `json:"suggested_contract_type"`
	SuggestedDurationMonths int       `json:"suggested_duration_months"`
	SuggestedContractFrom   string    `json:"suggested_contract_from"`
	SuggestedContractTo     string    `json:"suggested_contract_to"`
	IsUdcCapReached         bool      `json:"is_udc_cap_reached"`
	SuggestedBasicSalary    float64   `json:"suggested_basic_salary"`
	RecommendationReason    string    `json:"recommendation_reason"`
}

// ----------------------------------------------------------------------------
// 2. Contract Expiry Alerts List
// ----------------------------------------------------------------------------

type ContractExpiringItem struct {
	EmployeeID        string    `json:"employee_id"`
	EmpCode           string    `json:"emp_code"`
	FullName          string    `json:"full_name"`
	Plant             *RefBrief `json:"plant,omitempty"`
	Department        *RefBrief `json:"department,omitempty"`
	Line              *RefBrief `json:"line,omitempty"`
	Position          *RefBrief `json:"position,omitempty"`
	CurrentContractID string    `json:"current_contract_id"`
	ContractType      *RefBrief `json:"contract_type,omitempty"`
	ContractFrom      string    `json:"contract_from"`
	ContractTo        string    `json:"contract_to"`
	DaysRemaining     int       `json:"days_remaining"`
	UrgencyTier       string    `json:"urgency_tier"` // "URGENT_15", "SOON_30", "NORMAL_45", "UPCOMING_60"
	BasicSalary       float64   `json:"basic_salary"`
	EvaluationID      string    `json:"evaluation_id,omitempty"`
	EvaluationStatus  string    `json:"evaluation_status,omitempty"`
	IsUdcCapReached   bool      `json:"is_udc_cap_reached"`
}

type ContractExpiringListReq struct {
	g.Meta           `path:"/contracts/expiring" method:"get" tags:"Contract Lifecycle" summary:"List expiring contracts"`
	WithinDays       int    `json:"within_days" in:"query"` // 0 = fall back to profile_setting.contract_expiry_alert_days
	PlantID          string `json:"plant_id" in:"query"`
	DepartmentID     string `json:"department_id" in:"query"`
	UrgencyTier      string `json:"urgency_tier" in:"query"`
	ContractTypeCode string `json:"contract_type_code" in:"query"`
}

type ContractExpiringListRes struct {
	g.Meta `mime:"application/json"`
	Data   []ContractExpiringItem `json:"data"`
	Total  int                    `json:"total"`
}

// ----------------------------------------------------------------------------
// 3. Contract Evaluations Queue
// ----------------------------------------------------------------------------

type ContractEvaluationItem struct {
	ID                       string    `json:"id"`
	EmployeeID               string    `json:"employee_id"`
	EmpCode                  string    `json:"emp_code"`
	FullName                 string    `json:"full_name"`
	Plant                    *RefBrief `json:"plant,omitempty"`
	Department               *RefBrief `json:"department,omitempty"`
	Line                     *RefBrief `json:"line,omitempty"`
	Position                 *RefBrief `json:"position,omitempty"`
	CurrentContractID        string    `json:"current_contract_id"`
	CurrentContractType      *RefBrief `json:"current_contract_type,omitempty"`
	CurrentContractFrom      string    `json:"current_contract_from"`
	CurrentContractTo        string    `json:"current_contract_to"`
	Status                   string    `json:"status"`
	SuggestedContractType    *RefBrief `json:"suggested_contract_type,omitempty"`
	SuggestedDurationMonths  int       `json:"suggested_duration_months"`
	SuggestedContractFrom    string    `json:"suggested_contract_from"`
	SuggestedContractTo      string    `json:"suggested_contract_to"`
	IsUdcCapReached          bool      `json:"is_udc_cap_reached"`
	AttendanceRate           *float64  `json:"attendance_rate,omitempty"`
	DisciplinaryCount        int       `json:"disciplinary_count"`
	SupervisorScore          *float64  `json:"supervisor_score,omitempty"`
	SupervisorRecommendation string    `json:"supervisor_recommendation,omitempty"`
	SupervisorNotes          string    `json:"supervisor_notes,omitempty"`
	EvaluatedBy              string    `json:"evaluated_by,omitempty"`
	EvaluatedAt              string    `json:"evaluated_at,omitempty"`
	MgmtDecision             string    `json:"mgmt_decision,omitempty"`
	ProposedBasicSalary      *float64  `json:"proposed_basic_salary,omitempty"`
	ProposedDurationMonths   *int      `json:"proposed_duration_months,omitempty"`
	ProposedStartDate        string    `json:"proposed_start_date,omitempty"`
	ProposedEndDate          string    `json:"proposed_end_date,omitempty"`
	WorkerDecision           string    `json:"worker_decision,omitempty"`
	WorkerDecisionAt         string    `json:"worker_decision_at,omitempty"`
	CreatedAt                string    `json:"created_at"`
	UpdatedAt                string    `json:"updated_at"`
}

type ContractEvaluationListReq struct {
	g.Meta       `path:"/contracts/evaluations" method:"get" tags:"Contract Lifecycle" summary:"List contract evaluations in queue"`
	Status       string `json:"status" in:"query"`
	PlantID      string `json:"plant_id" in:"query"`
	DepartmentID string `json:"department_id" in:"query"`
	ListQuery
}

type ContractEvaluationListRes struct {
	g.Meta `mime:"application/json"`
	Data   []ContractEvaluationItem `json:"data"`
	Page   PageMeta                 `json:"meta"`
}

type ContractEvaluationGenerateBatchReq struct {
	g.Meta     `path:"/contracts/evaluations/generate-batch" method:"post" tags:"Contract Lifecycle" summary:"Generate evaluation queue records for upcoming expiries"`
	WithinDays int `json:"within_days" v:"min:0"` // 0 = fall back to profile_setting.contract_expiry_alert_days
}

type ContractEvaluationGenerateBatchRes struct {
	GeneratedCount int `json:"generated_count"`
}

type ContractEvaluationSupervisorScoreReq struct {
	g.Meta                   `path:"/contracts/evaluations/:id/supervisor-score" method:"post" tags:"Contract Lifecycle" summary:"Submit supervisor scoring and recommendation"`
	ID                       string   `json:"id" v:"required"`
	SupervisorScore          float64  `json:"supervisor_score" v:"required|min:0|max:100"`
	SupervisorRecommendation string   `json:"supervisor_recommendation" v:"required|in:RENEW,RENEW_WITH_PROMOTION,END"`
	SupervisorNotes          string   `json:"supervisor_notes"`
	AttendanceRate           *float64 `json:"attendance_rate" v:"min:0|max:100"`
}

type ContractEvaluationSupervisorScoreRes struct {
	ID     string `json:"id"`
	Status string `json:"status"`
}

type ContractEvaluationMgmtDecisionReq struct {
	g.Meta                 `path:"/contracts/evaluations/:id/mgmt-decision" method:"post" tags:"Contract Lifecycle" summary:"Submit management decision (approval / termination)"`
	ID                     string  `json:"id" v:"required"`
	MgmtDecision           string  `json:"mgmt_decision" v:"required|in:APPROVE_RENEWAL,AUTO_UDC,TERMINATE"`
	ProposedContractTypeID string  `json:"proposed_contract_type_id"`
	ProposedDurationMonths int     `json:"proposed_duration_months" v:"min:0"`
	ProposedBasicSalary    float64 `json:"proposed_basic_salary" v:"min:0"`
	ProposedStartDate      string  `json:"proposed_start_date"`
	ProposedEndDate        string  `json:"proposed_end_date"`
	DirectExecute          bool    `json:"direct_execute"` // If true, executes renewal directly without waiting for worker ESS
}

type ContractEvaluationMgmtDecisionRes struct {
	ID     string `json:"id"`
	Status string `json:"status"`
}

// ----------------------------------------------------------------------------
// 4. Batch Contract Renewal (Atomic 1,000 Workers)
// ----------------------------------------------------------------------------

type BatchRenewItemReq struct {
	EmployeeID           string   `json:"employee_id" v:"required"`
	CurrentContractID    string   `json:"current_contract_id" v:"required"`
	TargetContractTypeID string   `json:"target_contract_type_id"`
	DurationMonths       int      `json:"duration_months" v:"min:0"`
	NewBasicSalary       *float64 `json:"new_basic_salary" v:"min:0"`
	StartDate            string   `json:"start_date" v:"required"`
	EndDate              string   `json:"end_date"`
}

type ContractBatchRenewReq struct {
	g.Meta        `path:"/contracts/batch-renew" method:"post" tags:"Contract Lifecycle" summary:"Atomic bulk batch renewal of up to 1000 contracts"`
	Items         []BatchRenewItemReq `json:"items" v:"required"`
	ChangeReason  string              `json:"change_reason" v:"required"`
	EvaluationIDs []string            `json:"evaluation_ids"`
}

type ContractBatchRenewRes struct {
	RenewedCount int      `json:"renewed_count"`
	UdcConverted int      `json:"udc_converted"`
	FdcRenewed   int      `json:"fdc_renewed"`
	RenewedIDs   []string `json:"renewed_ids"`
}

// ----------------------------------------------------------------------------
// 5. Worker Self-Service Digital Offer (ESS)
// ----------------------------------------------------------------------------

type ContractMyPendingOfferReq struct {
	g.Meta `path:"/contracts/my-pending-offer" method:"get" tags:"Contract Lifecycle" summary:"Worker gets pending contract offer"`
}

type ContractMyPendingOfferRes struct {
	g.Meta               `mime:"application/json"`
	EvaluationID         string    `json:"evaluation_id"`
	EmployeeID           string    `json:"employee_id"`
	FullName             string    `json:"full_name"`
	EmpCode              string    `json:"emp_code"`
	ProposedContractType *RefBrief `json:"proposed_contract_type"`
	ProposedDuration     int       `json:"proposed_duration_months"`
	ProposedStartDate    string    `json:"proposed_start_date"`
	ProposedEndDate      string    `json:"proposed_end_date"`
	ProposedBasicSalary  float64   `json:"proposed_basic_salary"`
	PlantName            string    `json:"plant_name"`
	DepartmentName       string    `json:"department_name"`
	PositionName         string    `json:"position_name"`
	CreatedAt            string    `json:"created_at"`
}

type ContractWorkerDecisionReq struct {
	g.Meta        `path:"/contracts/evaluations/:id/worker-decision" method:"post" tags:"Contract Lifecycle" summary:"Worker accepts or declines contract renewal offer"`
	ID            string `json:"id" v:"required"`
	Decision      string `json:"decision" v:"required|in:ACCEPTED,DECLINED"`
	SignatureData string `json:"signature_data"`
}

type ContractWorkerDecisionRes struct {
	ID        string `json:"id"`
	Status    string `json:"status"`
	IsRenewed bool   `json:"is_renewed"`
}

// ----------------------------------------------------------------------------
// 6. Print Contract Evaluation Cards PDF Report
// ----------------------------------------------------------------------------

type ContractEvaluationPrintPdfReq struct {
	g.Meta      `path:"/contracts/evaluations/print-pdf" method:"post" tags:"Contract Lifecycle" summary:"Generate a single PDF report of evaluation cards for selected employees"`
	EmployeeIDs []string `json:"employee_ids" v:"required"`
}

type ContractEvaluationPrintPdfRes struct {
	URL              string `json:"url"`
	ExpiresInSeconds int    `json:"expires_in_seconds"`
}
