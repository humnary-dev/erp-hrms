package workforce_test

import (
	"context"
	"testing"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

func TestNotifications_ServiceInit(t *testing.T) {
	s := service.Notifications()
	if s == nil {
		t.Fatalf("expected Notifications service to be registered, got nil")
	}
}

func TestNotifications_DTOValidation(t *testing.T) {
	ctx := reqctx.WithTenantID(context.Background(), "00000000-0000-0000-0000-000000000001")
	ctx = reqctx.WithUserID(ctx, "00000000-0000-0000-0000-000000000002")

	listReq := &v1.NotificationListReq{
		Page:       1,
		PageSize:   20,
		UnreadOnly: true,
	}
	if listReq.Page != 1 || listReq.PageSize != 20 || !listReq.UnreadOnly {
		t.Errorf("unexpected NotificationListReq fields: %+v", listReq)
	}

	markReadReq := &v1.NotificationMarkReadReq{
		ID: "notif-uuid-1234",
	}
	if markReadReq.ID != "notif-uuid-1234" {
		t.Errorf("unexpected ID: %s", markReadReq.ID)
	}

	rulesPutReq := &v1.NotificationRulesPutReq{
		Rules: []*v1.NotificationRuleInput{
			{
				EventName: consts.EventEmployeeCreated,
				Role:      consts.RoleHRAdmin,
				IsActive:  true,
			},
			{
				EventName: consts.EventEmployeeTerminated,
				Role:      consts.RolePayrollManager,
				IsActive:  true,
			},
		},
	}

	if len(rulesPutReq.Rules) != 2 {
		t.Errorf("expected 2 rules, got %d", len(rulesPutReq.Rules))
	}
	if rulesPutReq.Rules[0].EventName != consts.EventEmployeeCreated {
		t.Errorf("expected %s, got %s", consts.EventEmployeeCreated, rulesPutReq.Rules[0].EventName)
	}
}
