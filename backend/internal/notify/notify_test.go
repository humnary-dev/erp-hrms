package notify_test

import (
	"context"
	"testing"
	"time"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/notify"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/internal/service"
	"github.com/factoryhrms/hrms-backend/internal/testutil"
	"github.com/gogf/gf/v2/frame/g"

	_ "github.com/factoryhrms/hrms-backend/internal/cmd"
)

func TestNotify_DispatchRequiresTenant(t *testing.T) {
	ctx := context.Background() // No tenant in context
	err := notify.Dispatch(ctx, consts.EventEmployeeCreated, "Test Title", "Test Body", "")
	if err != dbkit.ErrNoTenant {
		t.Errorf("expected dbkit.ErrNoTenant, got %v", err)
	}
}

func addRule(t *testing.T, ctx context.Context, tenantID, eventName, role string, isActive bool) {
	t.Helper()
	err := dbkit.TransactionAsRole(ctx, tenantID, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "notification_rule_setting").Data(g.Map{
			"tenant_id":  tenantID,
			"event_name": eventName,
			"role":       role,
			"is_active":  isActive,
		}).Insert()
		return err
	})
	if err != nil {
		t.Fatalf("addRule: %v", err)
	}
}

func unreadCount(t *testing.T, ctx context.Context, tenantID, userID string) int {
	t.Helper()
	ctx = reqctx.WithUserID(reqctx.WithTenantID(ctx, tenantID), userID)
	res, err := service.Notifications().NotificationList(ctx, &v1.NotificationListReq{UnreadOnly: true, Page: 1, PageSize: 50})
	if err != nil {
		t.Fatalf("NotificationList for %s: %v", userID, err)
	}
	return res.UnreadCount
}

func TestDispatch_NoRuleIsNoop(t *testing.T) {
	ctx := testutil.Setup(t)
	tenant := testutil.NewTenant(t, ctx)
	adminID, _ := testutil.NewUser(t, ctx, tenant.ID, "HR_ADMIN")

	dispatchCtx := reqctx.WithUserID(reqctx.WithTenantID(ctx, tenant.ID), adminID)
	if err := dbkit.Transaction(dispatchCtx, func(ctx context.Context) error {
		return notify.Dispatch(ctx, "EVENT_WITH_NO_CONFIGURED_RULE", "title", "detail", "")
	}); err != nil {
		t.Fatalf("Dispatch with no configured rule should be a no-op, got error: %v", err)
	}

	if got := unreadCount(t, ctx, tenant.ID, adminID); got != 0 {
		t.Fatalf("expected 0 notifications with no matching rule, got %d", got)
	}
}

func TestDispatch_RoutesToActiveUsersHoldingTheRoleOnly(t *testing.T) {
	ctx := testutil.Setup(t)
	tenant := testutil.NewTenant(t, ctx)
	adminID, _ := testutil.NewUser(t, ctx, tenant.ID, "HR_ADMIN")
	officerID, _ := testutil.NewUser(t, ctx, tenant.ID, "HR_OFFICER")
	inactiveAdminID, _ := testutil.NewUser(t, ctx, tenant.ID, "HR_ADMIN")

	if err := dbkit.TransactionAsRole(ctx, tenant.ID, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "users").Where("id", inactiveAdminID).Data(g.Map{"is_active": false}).Update()
		return err
	}); err != nil {
		t.Fatalf("deactivate user: %v", err)
	}

	addRule(t, ctx, tenant.ID, "TEST_EVENT_ROLE_ROUTING", "HR_ADMIN", true)

	dispatchCtx := reqctx.WithUserID(reqctx.WithTenantID(ctx, tenant.ID), adminID)
	if err := dbkit.Transaction(dispatchCtx, func(ctx context.Context) error {
		return notify.Dispatch(ctx, "TEST_EVENT_ROLE_ROUTING", "Test event", "some detail", "")
	}); err != nil {
		t.Fatalf("Dispatch: %v", err)
	}

	if got := unreadCount(t, ctx, tenant.ID, adminID); got != 1 {
		t.Fatalf("active HR_ADMIN: expected 1 notification, got %d", got)
	}
	if got := unreadCount(t, ctx, tenant.ID, officerID); got != 0 {
		t.Fatalf("HR_OFFICER (unrouted role): expected 0 notifications, got %d", got)
	}
	if got := unreadCount(t, ctx, tenant.ID, inactiveAdminID); got != 0 {
		t.Fatalf("inactive HR_ADMIN: expected 0 notifications, got %d", got)
	}
}

func TestDispatch_InactiveRuleIsIgnored(t *testing.T) {
	ctx := testutil.Setup(t)
	tenant := testutil.NewTenant(t, ctx)
	adminID, _ := testutil.NewUser(t, ctx, tenant.ID, "HR_ADMIN")

	addRule(t, ctx, tenant.ID, "TEST_EVENT_INACTIVE_RULE", "HR_ADMIN", false)

	dispatchCtx := reqctx.WithUserID(reqctx.WithTenantID(ctx, tenant.ID), adminID)
	if err := dbkit.Transaction(dispatchCtx, func(ctx context.Context) error {
		return notify.Dispatch(ctx, "TEST_EVENT_INACTIVE_RULE", "Test event", "some detail", "")
	}); err != nil {
		t.Fatalf("Dispatch: %v", err)
	}

	if got := unreadCount(t, ctx, tenant.ID, adminID); got != 0 {
		t.Fatalf("is_active=false rule should not fire, got %d notifications", got)
	}
}

func TestDispatch_BodyPrefixedWithEmployeeWhenAggregateResolves(t *testing.T) {
	ctx := testutil.Setup(t)
	tenant := testutil.NewTenant(t, ctx)
	adminID, _ := testutil.NewUser(t, ctx, tenant.ID, "HR_ADMIN")

	addRule(t, ctx, tenant.ID, "TEST_EVENT_WITH_EMPLOYEE", "HR_ADMIN", true)

	fullCtx := reqctx.WithUserID(reqctx.WithTenantID(ctx, tenant.ID), adminID)
	empRes, err := service.EmployeeRegistry().Create(fullCtx, &v1.EmployeeCreateReq{
		BadgeNo:              "TSTB0001",
		FullName:             "Notify Test Employee",
		DateOfBirth:          "1995-05-05",
		NationalID:           "NT000001",
		MobilePrimary:        "+855-12-000001",
		EmploymentContractID: tenant.EmploymentContractID,
		BasicWageMonthly:     200,
		JoinDate:             time.Now().Format("2006-01-02"),
		PlantID:              tenant.PlantID,
		DepartmentID:         tenant.DepartmentID,
	})
	if err != nil {
		t.Fatalf("create employee fixture: %v", err)
	}

	if err := dbkit.Transaction(fullCtx, func(ctx context.Context) error {
		return notify.Dispatch(ctx, "TEST_EVENT_WITH_EMPLOYEE", "Test event", "did a thing", empRes.ID)
	}); err != nil {
		t.Fatalf("Dispatch: %v", err)
	}

	res, err := service.Notifications().NotificationList(fullCtx, &v1.NotificationListReq{Page: 1, PageSize: 10})
	if err != nil {
		t.Fatalf("NotificationList: %v", err)
	}
	if len(res.Items) == 0 {
		t.Fatalf("expected at least 1 notification, got 0")
	}
	found := false
	for _, item := range res.Items {
		if item.EventName != "TEST_EVENT_WITH_EMPLOYEE" {
			continue
		}
		found = true
		if item.Body == "did a thing" {
			t.Fatalf("expected body to be prefixed with employee code/name, got literal detail only: %q", item.Body)
		}
		if item.AggregateID == nil || *item.AggregateID != empRes.ID {
			t.Fatalf("expected aggregate_id to be set to the employee id, got %+v", item.AggregateID)
		}
	}
	if !found {
		t.Fatalf("did not find the TEST_EVENT_WITH_EMPLOYEE notification among: %+v", res.Items)
	}
}
