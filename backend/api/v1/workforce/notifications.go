package workforce

import "github.com/gogf/gf/v2/frame/g"

type NotificationItem struct {
	ID              string  `json:"id"`
	RecipientUserID string  `json:"recipient_user_id"`
	EventName       string  `json:"event_name"`
	Title           string  `json:"title"`
	Body            string  `json:"body"`
	AggregateID     *string `json:"aggregate_id,omitempty"`
	ActorUserID     *string `json:"actor_user_id,omitempty"`
	ReadAt          *string `json:"read_at,omitempty"`
	CreatedAt       string  `json:"created_at"`
}

type NotificationListReq struct {
	g.Meta     `path:"/notifications" method:"get" tags:"Notifications" summary:"Get current user in-app notifications"`
	Page       int  `json:"page" d:"1"`
	PageSize   int  `json:"page_size" d:"20"`
	UnreadOnly bool `json:"unread_only" d:"false"`
}

type NotificationListRes struct {
	g.Meta      `mime:"application/json"`
	Items       []*NotificationItem `json:"items"`
	Total       int                 `json:"total"`
	UnreadCount int                 `json:"unread_count"`
	Page        int                 `json:"page"`
	PageSize    int                 `json:"page_size"`
}

type NotificationMarkReadReq struct {
	g.Meta `path:"/notifications/:id/read" method:"post" tags:"Notifications" summary:"Mark a specific notification as read"`
	ID     string `json:"id" v:"required"`
}

type NotificationMarkReadRes struct {
	Success bool `json:"success"`
}

type NotificationMarkAllReadReq struct {
	g.Meta `path:"/notifications/mark-all-read" method:"post" tags:"Notifications" summary:"Mark all current user unread notifications as read"`
}

type NotificationMarkAllReadRes struct {
	MarkedCount int `json:"marked_count"`
}

type NotificationRuleItem struct {
	ID        string  `json:"id,omitempty"`
	EventName string  `json:"event_name"`
	Role      string  `json:"role"`
	IsActive  bool    `json:"is_active"`
	UpdatedAt string  `json:"updated_at,omitempty"`
	UpdatedBy *string `json:"updated_by,omitempty"`
}

type NotificationRuleInput struct {
	EventName string `json:"event_name" v:"required"`
	Role      string `json:"role" v:"required"`
	IsActive  bool   `json:"is_active"`
}

type NotificationRulesGetReq struct {
	g.Meta `path:"/settings/notification-rules" method:"get" tags:"Notifications" summary:"Get notification routing rules matrix"`
}

type NotificationRulesGetRes struct {
	g.Meta          `mime:"application/json"`
	Rules           []*NotificationRuleItem `json:"rules"`
	AvailableEvents []string                `json:"available_events"`
	AvailableRoles  []string                `json:"available_roles"`
}

type NotificationRulesPutReq struct {
	g.Meta `path:"/settings/notification-rules" method:"put" tags:"Notifications" summary:"Save/replace notification routing rules"`
	Rules  []*NotificationRuleInput `json:"rules" v:"required"`
}

type NotificationRulesPutRes struct {
	Success bool `json:"success"`
}

type NotificationSummaryItem struct {
	NotificationType string `json:"notification_type"`
	Label            string `json:"label"`
	Count            int    `json:"count"`
	DeepLinkPath     string `json:"deep_link_path"`
	DeepLinkQuery    string `json:"deep_link_query,omitempty"`
}

type NotificationSummaryReq struct {
	g.Meta `path:"/notifications/summary" method:"get" tags:"Notifications" summary:"Per-type qualifying record counts with deep-link targets"`
}

type NotificationSummaryRes struct {
	g.Meta `mime:"application/json"`
	Items  []*NotificationSummaryItem `json:"items"`
}
