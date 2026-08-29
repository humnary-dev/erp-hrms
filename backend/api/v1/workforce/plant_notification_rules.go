package workforce

import "github.com/gogf/gf/v2/frame/g"

type PlantNotificationTimingItem struct {
	NotificationType string `json:"notification_type"`
	TimingMode       string `json:"timing_mode"`
	DaysBefore       *int   `json:"days_before,omitempty"`
}

type PlantNotificationRuleItem struct {
	ID               string  `json:"id,omitempty"`
	NotificationType string  `json:"notification_type"`
	Role             string  `json:"role"`
	IsActive         bool    `json:"is_active"`
	UpdatedAt        string  `json:"updated_at,omitempty"`
	UpdatedBy        *string `json:"updated_by,omitempty"`
}

type PlantNotificationTimingInput struct {
	NotificationType string `json:"notification_type" v:"required"`
	TimingMode       string `json:"timing_mode" v:"required|in:IMMEDIATE,DAYS_BEFORE"`
	DaysBefore       *int   `json:"days_before"`
}

type PlantNotificationRuleInput struct {
	NotificationType string `json:"notification_type" v:"required"`
	Role             string `json:"role" v:"required"`
	IsActive         bool   `json:"is_active"`
}

type PlantNotificationRulesGetReq struct {
	g.Meta  `path:"/plants/:id/notification-rules" method:"get" tags:"Plants" summary:"Get plant notification timing and role routing"`
	PlantID string `json:"id" in:"path" v:"required"`
}

type PlantNotificationRulesGetRes struct {
	g.Meta           `mime:"application/json"`
	PlantID          string                         `json:"plant_id"`
	Timing           []*PlantNotificationTimingItem `json:"timing"`
	Rules            []*PlantNotificationRuleItem   `json:"rules"`
	AvailableTypes   []string                       `json:"available_types"`
	AvailableRoles   []string                       `json:"available_roles"`
}

type PlantNotificationRulesPutReq struct {
	g.Meta  `path:"/plants/:id/notification-rules" method:"put" tags:"Plants" summary:"Save plant notification timing and role routing"`
	PlantID string                          `json:"id" in:"path" v:"required"`
	Timing  []*PlantNotificationTimingInput `json:"timing" v:"required"`
	Rules   []*PlantNotificationRuleInput     `json:"rules" v:"required"`
}

type PlantNotificationRulesPutRes struct {
	g.Meta  `mime:"application/json"`
	PlantID string `json:"plant_id"`
	Success bool   `json:"success"`
}
