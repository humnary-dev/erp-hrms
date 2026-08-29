package workforce

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type NotificationsController struct{}

func NewNotificationsController() *NotificationsController {
	return &NotificationsController{}
}

func (c *NotificationsController) NotificationList(ctx context.Context, req *v1.NotificationListReq) (*v1.NotificationListRes, error) {
	return service.Notifications().NotificationList(ctx, req)
}

func (c *NotificationsController) NotificationMarkRead(ctx context.Context, req *v1.NotificationMarkReadReq) (*v1.NotificationMarkReadRes, error) {
	return service.Notifications().NotificationMarkRead(ctx, req)
}

func (c *NotificationsController) NotificationMarkAllRead(ctx context.Context, req *v1.NotificationMarkAllReadReq) (*v1.NotificationMarkAllReadRes, error) {
	return service.Notifications().NotificationMarkAllRead(ctx, req)
}

func (c *NotificationsController) NotificationRulesGet(ctx context.Context, req *v1.NotificationRulesGetReq) (*v1.NotificationRulesGetRes, error) {
	return service.Notifications().NotificationRulesGet(ctx, req)
}

func (c *NotificationsController) NotificationRulesPut(ctx context.Context, req *v1.NotificationRulesPutReq) (*v1.NotificationRulesPutRes, error) {
	return service.Notifications().NotificationRulesPut(ctx, req)
}

func (c *NotificationsController) NotificationSummary(ctx context.Context, req *v1.NotificationSummaryReq) (*v1.NotificationSummaryRes, error) {
	return service.Notifications().NotificationSummary(ctx, req)
}
