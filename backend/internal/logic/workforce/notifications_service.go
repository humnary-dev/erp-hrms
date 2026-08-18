package workforce

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type notificationsService struct{}

func init() {
	service.RegisterNotifications(&notificationsService{})
}

var AvailableNotificationEvents = []string{
	consts.EventEmployeeCreated,
	consts.EventEmployeeUpdated,
	consts.EventEmployeePositionChanged,
	consts.EventEmployeeCodeChanged,
	consts.EventEmployeeTerminated,
	consts.EventEmployeeReinstated,
	consts.EventBankAccountChanged,
	consts.EventDisciplinaryRecordCreated,
	consts.EventDisciplinaryRecordResolved,
}

func (s *notificationsService) NotificationList(ctx context.Context, req *v1.NotificationListReq) (*v1.NotificationListRes, error) {
	tenantID := reqctx.TenantID(ctx)
	if tenantID == "" {
		return nil, dbkit.ErrNoTenant
	}
	userID := reqctx.UserID(ctx)
	if userID == "" {
		return nil, fmt.Errorf("user context required")
	}

	page := req.Page
	if page < 1 {
		page = 1
	}
	pageSize := req.PageSize
	if pageSize < 1 || pageSize > 100 {
		pageSize = 20
	}

	var res v1.NotificationListRes
	res.Page = page
	res.PageSize = pageSize
	res.Items = make([]*v1.NotificationItem, 0)

	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		// Calculate unread count
		unreadCount, err := dbkit.Model(ctx, "tbl_notification").
			Where("tenant_id", tenantID).
			Where("recipient_user_id", userID).
			Where("read_at IS NULL").
			Count()
		if err != nil {
			return fmt.Errorf("count unread notifications: %w", err)
		}
		res.UnreadCount = unreadCount

		query := dbkit.Model(ctx, "tbl_notification").
			Where("tenant_id", tenantID).
			Where("recipient_user_id", userID)

		if req.UnreadOnly {
			query = query.Where("read_at IS NULL")
		}

		total, err := query.Count()
		if err != nil {
			return fmt.Errorf("count notifications: %w", err)
		}
		res.Total = total

		rows, err := query.
			Order("created_at DESC").
			Page(page, pageSize).
			All()
		if err != nil {
			return fmt.Errorf("list notifications: %w", err)
		}

		for _, row := range rows {
			item := &v1.NotificationItem{
				ID:              row["id"].String(),
				RecipientUserID: row["recipient_user_id"].String(),
				EventName:       row["event_name"].String(),
				Title:           row["title"].String(),
				Body:            row["body"].String(),
				CreatedAt:       row["created_at"].String(),
			}
			if !row["aggregate_id"].IsEmpty() {
				v := row["aggregate_id"].String()
				item.AggregateID = &v
			}
			if !row["actor_user_id"].IsEmpty() {
				v := row["actor_user_id"].String()
				item.ActorUserID = &v
			}
			if !row["read_at"].IsEmpty() {
				v := row["read_at"].String()
				item.ReadAt = &v
			}
			res.Items = append(res.Items, item)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}

	return &res, nil
}

func (s *notificationsService) NotificationMarkRead(ctx context.Context, req *v1.NotificationMarkReadReq) (*v1.NotificationMarkReadRes, error) {
	tenantID := reqctx.TenantID(ctx)
	if tenantID == "" {
		return nil, dbkit.ErrNoTenant
	}
	userID := reqctx.UserID(ctx)
	if userID == "" {
		return nil, fmt.Errorf("user context required")
	}

	now := gtime.Now()
	_, err := dbkit.Model(ctx, "tbl_notification").
		Where("id", req.ID).
		Where("tenant_id", tenantID).
		Where("recipient_user_id", userID).
		Where("read_at IS NULL").
		Data(g.Map{"read_at": now}).
		Update()
	if err != nil {
		return nil, fmt.Errorf("mark notification read: %w", err)
	}

	return &v1.NotificationMarkReadRes{Success: true}, nil
}

func (s *notificationsService) NotificationMarkAllRead(ctx context.Context, req *v1.NotificationMarkAllReadReq) (*v1.NotificationMarkAllReadRes, error) {
	tenantID := reqctx.TenantID(ctx)
	if tenantID == "" {
		return nil, dbkit.ErrNoTenant
	}
	userID := reqctx.UserID(ctx)
	if userID == "" {
		return nil, fmt.Errorf("user context required")
	}

	now := gtime.Now()
	res, err := dbkit.Model(ctx, "tbl_notification").
		Where("tenant_id", tenantID).
		Where("recipient_user_id", userID).
		Where("read_at IS NULL").
		Data(g.Map{"read_at": now}).
		Update()
	if err != nil {
		return nil, fmt.Errorf("mark all notifications read: %w", err)
	}

	affected, _ := res.RowsAffected()
	return &v1.NotificationMarkAllReadRes{MarkedCount: int(affected)}, nil
}

func (s *notificationsService) NotificationRulesGet(ctx context.Context, req *v1.NotificationRulesGetReq) (*v1.NotificationRulesGetRes, error) {
	tenantID := reqctx.TenantID(ctx)
	if tenantID == "" {
		return nil, dbkit.ErrNoTenant
	}

	rows, err := dbkit.Model(ctx, "notification_rule_setting").
		Where("tenant_id", tenantID).
		Order("event_name ASC, role ASC").
		All()
	if err != nil {
		return nil, fmt.Errorf("get notification rules: %w", err)
	}

	rules := make([]*v1.NotificationRuleItem, 0, len(rows))
	for _, row := range rows {
		item := &v1.NotificationRuleItem{
			ID:        row["id"].String(),
			EventName: row["event_name"].String(),
			Role:      row["role"].String(),
			IsActive:  row["is_active"].Bool(),
			UpdatedAt: row["updated_at"].String(),
		}
		if !row["updated_by"].IsEmpty() {
			v := row["updated_by"].String()
			item.UpdatedBy = &v
		}
		rules = append(rules, item)
	}

	return &v1.NotificationRulesGetRes{
		Rules:           rules,
		AvailableEvents: AvailableNotificationEvents,
		AvailableRoles:  consts.AllRoles,
	}, nil
}

func (s *notificationsService) NotificationRulesPut(ctx context.Context, req *v1.NotificationRulesPutReq) (*v1.NotificationRulesPutRes, error) {
	tenantID := reqctx.TenantID(ctx)
	if tenantID == "" {
		return nil, dbkit.ErrNoTenant
	}
	userID := reqctx.UserID(ctx)

	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		now := gtime.Now()
		var updatedBy *string
		if userID != "" {
			updatedBy = &userID
		}

		for _, rule := range req.Rules {
			data := g.Map{
				"id":         uuid.NewString(),
				"tenant_id":  tenantID,
				"event_name": rule.EventName,
				"role":       rule.Role,
				"is_active":  rule.IsActive,
				"updated_at": now,
				"updated_by": updatedBy,
			}

			_, err := dbkit.Model(ctx, "notification_rule_setting").
				Data(data).
				OnConflict("tenant_id, event_name, role").
				Save()
			if err != nil {
				return fmt.Errorf("save notification rule %s/%s: %w", rule.EventName, rule.Role, err)
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}

	return &v1.NotificationRulesPutRes{Success: true}, nil
}
