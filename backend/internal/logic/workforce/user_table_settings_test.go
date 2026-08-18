package workforce_test

import (
	"context"
	"testing"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

func TestUserTableSettings_ServiceInit(t *testing.T) {
	s := service.UserTableSettings()
	if s == nil {
		t.Fatalf("expected UserTableSettings service to be registered, got nil")
	}
}

func TestUserTableSettings_DTOs(t *testing.T) {
	ctx := reqctx.WithTenantID(context.Background(), "00000000-0000-0000-0000-000000000001")
	ctx = reqctx.WithUserID(ctx, "00000000-0000-0000-0000-000000000002")

	putReq := &v1.UserTableSettingPutReq{
		TableKey:       "workforce_table",
		VisibleColumns: []string{"empCode", "lastName", "deptName", "status"},
		HiddenColumns:  []string{"shiftGroup", "grade"},
		ColumnOrder:    []string{"empCode", "lastName", "deptName", "status", "shiftGroup", "grade"},
		PageSize:       50,
	}

	if putReq.TableKey != "workforce_table" {
		t.Errorf("expected table_key workforce_table, got %s", putReq.TableKey)
	}
	if len(putReq.VisibleColumns) != 4 {
		t.Errorf("expected 4 visible columns, got %d", len(putReq.VisibleColumns))
	}
}
