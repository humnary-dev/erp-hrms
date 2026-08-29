package workforce

import "github.com/gogf/gf/v2/frame/g"

// --- GET /training/programmes ---

type TrainingProgrammeListReq struct {
	g.Meta          `path:"/training/programmes" method:"get" tags:"Training Management" summary:"List training programmes"`
	IncludeInactive bool `json:"include_inactive" in:"query"`
}

type TrainingProgrammeItem struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	Category string `json:"category,omitempty"`
	IsActive bool   `json:"is_active"`
}

type TrainingProgrammeListRes struct {
	g.Meta `mime:"application/json"`
	Data   []TrainingProgrammeItem `json:"data"`
}

// --- POST /training/programmes ---

type TrainingProgrammeCreateReq struct {
	g.Meta   `path:"/training/programmes" method:"post" tags:"Training Management" summary:"Create a training programme"`
	Name     string `json:"name" v:"required|length:1,120"`
	Category string `json:"category" v:"max-length:60"`
}

type TrainingProgrammeCreateRes struct {
	g.Meta `mime:"application/json"`
	ID     string `json:"id"`
}

// --- PATCH /training/programmes/:id ---

type TrainingProgrammeUpdateReq struct {
	g.Meta   `path:"/training/programmes/:id" method:"patch" tags:"Training Management" summary:"Update a training programme"`
	ID       string  `json:"id" in:"path" v:"required|uuid"`
	Name     *string `json:"name" v:"length:1,120"`
	Category *string `json:"category" v:"max-length:60"`
	IsActive *bool   `json:"is_active"`
}

type TrainingProgrammeUpdateRes struct {
	g.Meta `mime:"application/json"`
}

// --- DELETE /training/programmes/:id ---

type TrainingProgrammeDeleteReq struct {
	g.Meta `path:"/training/programmes/:id" method:"delete" tags:"Training Management" summary:"Deactivate a training programme"`
	ID     string `json:"id" in:"path" v:"required|uuid"`
}

type TrainingProgrammeDeleteRes struct {
	g.Meta `mime:"application/json"`
}

// --- GET /training/stats ---

type TrainingStatsReq struct {
	g.Meta `path:"/training/stats" method:"get" tags:"Training Management" summary:"Board summary counts — total sessions, scheduled, programmes, employees never trained"`
}

type TrainingStatsRes struct {
	g.Meta                `mime:"application/json"`
	TotalSessions         int `json:"total_sessions"`
	ScheduledSessions     int `json:"scheduled_sessions"`
	ProgrammeCount        int `json:"programme_count"`
	NeverTrainedEmployees int `json:"never_trained_employees"`
}

// --- GET /training/never-trained-employees ---

type TrainingNeverTrainedEmployeesReq struct {
	g.Meta `path:"/training/never-trained-employees" method:"get" tags:"Training Management" summary:"Employees who have never completed any training session"`
	ListQuery
	DepartmentID string `json:"department_id" in:"query"`
	LineID       string `json:"line_id" in:"query"`
	PositionID   string `json:"position_id" in:"query"`
}

type TrainingNeverTrainedEmployeesRes struct {
	g.Meta `mime:"application/json"`
	Data   []TrainingEligibleEmployeeItem `json:"data"`
	Page   PageMeta                       `json:"meta"`
}

// --- GET /training/sessions ---

type TrainingSessionListReq struct {
	g.Meta `path:"/training/sessions" method:"get" tags:"Training Management" summary:"Training board — paginated session list"`
	ListQuery
	ProgrammeID     string `json:"programme_id" in:"query"`
	SessionDateFrom string `json:"session_date_from" in:"query"`
	SessionDateTo   string `json:"session_date_to" in:"query"`
	PositionID      string `json:"position_id" in:"query"`
}

type TrainingSessionListItem struct {
	ID               string    `json:"id"`
	SessionDate      string    `json:"session_date"`
	Programme        *RefBrief `json:"programme,omitempty"`
	Location         string    `json:"location,omitempty"`
	Trainer          string    `json:"trainer,omitempty"`
	Description      string    `json:"description,omitempty"`
	Status           string    `json:"status"`
	ParticipantCount int       `json:"participant_count"`
	CreatedAt        string    `json:"created_at,omitempty"`
}

type TrainingSessionListRes struct {
	g.Meta `mime:"application/json"`
	Data   []TrainingSessionListItem `json:"data"`
	Page   PageMeta                  `json:"meta"`
}

// --- POST /training/sessions ---

type TrainingSessionCreateReq struct {
	g.Meta      `path:"/training/sessions" method:"post" tags:"Training Management" summary:"Create a training session (wizard page 1)"`
	ProgrammeID string `json:"programme_id" v:"required|uuid"`
	SessionDate string `json:"session_date" v:"required|date"`
	Location    string `json:"location"`
	Trainer     string `json:"trainer"`
	Description string `json:"description"`
}

type TrainingSessionCreateRes struct {
	g.Meta `mime:"application/json"`
	Data   TrainingSessionListItem `json:"data"`
}

// --- PATCH /training/sessions/:id ---

type TrainingSessionUpdateReq struct {
	g.Meta      `path:"/training/sessions/:id" method:"patch" tags:"Training Management" summary:"Update a training session"`
	ID          string  `json:"id" in:"path" v:"required|uuid"`
	SessionDate *string `json:"session_date" v:"date"`
	Location    *string `json:"location" v:"max-length:200"`
	Trainer     *string `json:"trainer" v:"max-length:120"`
	Description *string `json:"description"`
}

type TrainingSessionUpdateRes struct {
	g.Meta `mime:"application/json"`
	Data   TrainingSessionListItem `json:"data"`
}

// --- DELETE /training/sessions/:id ---

type TrainingSessionDeleteReq struct {
	g.Meta `path:"/training/sessions/:id" method:"delete" tags:"Training Management" summary:"Cancel a training session"`
	ID     string `json:"id" in:"path" v:"required|uuid"`
}

type TrainingSessionDeleteRes struct {
	g.Meta `mime:"application/json"`
}

// --- GET /training/sessions/:id/eligible-employees ---

type TrainingEligibleEmployeesReq struct {
	g.Meta `path:"/training/sessions/:id/eligible-employees" method:"get" tags:"Training Management" summary:"Employees eligible for enrollment (wizard page 2)"`
	ID     string `json:"id" in:"path" v:"required|uuid"`
	ListQuery
	DepartmentID string `json:"department_id" in:"query"`
	LineID       string `json:"line_id" in:"query"`
	PositionID   string `json:"position_id" in:"query"`
}

type TrainingEligibleEmployeeItem struct {
	ID            string    `json:"id"`
	EmpCode       string    `json:"emp_code"`
	FullName      string    `json:"full_name"`
	PreferredName string    `json:"preferred_name,omitempty"`
	Department    *RefBrief `json:"department,omitempty"`
	Line          *RefBrief `json:"line,omitempty"`
	Position      *RefBrief `json:"position,omitempty"`
}

type TrainingEligibleEmployeesRes struct {
	g.Meta `mime:"application/json"`
	Data   []TrainingEligibleEmployeeItem `json:"data"`
	Page   PageMeta                       `json:"meta"`
}

// --- GET /training/sessions/:id/participants ---

type TrainingParticipantsListReq struct {
	g.Meta `path:"/training/sessions/:id/participants" method:"get" tags:"Training Management" summary:"List enrolled participants for a session"`
	ID     string `json:"id" in:"path" v:"required|uuid"`
	ListQuery
}

type TrainingParticipantItem struct {
	EmployeeID    string    `json:"employee_id"`
	EmpCode       string    `json:"emp_code"`
	FullName      string    `json:"full_name"`
	PreferredName string    `json:"preferred_name,omitempty"`
	Department    *RefBrief `json:"department,omitempty"`
	Line          *RefBrief `json:"line,omitempty"`
	Position      *RefBrief `json:"position,omitempty"`
	Status        string    `json:"status"`
}

type TrainingParticipantsListRes struct {
	g.Meta `mime:"application/json"`
	Data   []TrainingParticipantItem `json:"data"`
	Page   PageMeta                  `json:"meta"`
}

// --- POST /training/sessions/:id/participants ---

type TrainingParticipantsAddReq struct {
	g.Meta      `path:"/training/sessions/:id/participants" method:"post" tags:"Training Management" summary:"Bulk-enroll employees in a session (wizard page 2)"`
	ID          string   `json:"id" in:"path" v:"required|uuid"`
	EmployeeIDs []string `json:"employee_ids" v:"required"`
}

type TrainingParticipantsAddRes struct {
	g.Meta `mime:"application/json"`
	Added  int `json:"added"`
}

// --- PATCH /training/sessions/:id/participants ---

type TrainingParticipantStatusUpdate struct {
	EmployeeID string `json:"employee_id" v:"required|uuid"`
	Status     string `json:"status" v:"required"`
}

type TrainingParticipantsUpdateReq struct {
	g.Meta       `path:"/training/sessions/:id/participants" method:"patch" tags:"Training Management" summary:"Bulk-update participant attendance status"`
	ID           string                            `json:"id" in:"path" v:"required|uuid"`
	Participants []TrainingParticipantStatusUpdate `json:"participants" v:"required"`
}

type TrainingParticipantsUpdateRes struct {
	g.Meta  `mime:"application/json"`
	Updated int `json:"updated"`
}

// --- POST /training/sessions/:id/complete ---

type TrainingSessionCompleteReq struct {
	g.Meta `path:"/training/sessions/:id/complete" method:"post" tags:"Training Management" summary:"Mark a training session as completed"`
	ID     string `json:"id" in:"path" v:"required|uuid"`
}

type TrainingSessionCompleteRes struct {
	g.Meta `mime:"application/json"`
	Data   TrainingSessionListItem `json:"data"`
}

// --- POST /training/sessions/print ---

type TrainingSessionPrintPdfReq struct {
	g.Meta     `path:"/training/sessions/print" method:"post" tags:"Training Management" summary:"Generate PDF of training schedule and trainee list for selected sessions"`
	SessionIDs []string `json:"session_ids" v:"required"`
}

type TrainingSessionPrintPdfRes struct {
	URL              string `json:"url"`
	ExpiresInSeconds int    `json:"expires_in_seconds"`
}

// --- POST /training/report ---

type TrainingReportReq struct {
	g.Meta     `path:"/training/report" method:"post" tags:"Training Management" summary:"Generate a printable PDF report of completed training sessions with trainee attendance for selected sessions"`
	SessionIDs []string `json:"session_ids" v:"required"`
}

type TrainingReportRes struct {
	g.Meta           `mime:"application/json"`
	URL              string `json:"url"`
	ExpiresInSeconds int    `json:"expires_in_seconds"`
	RowCount         int    `json:"row_count"`
}
