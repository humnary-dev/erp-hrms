package workforce

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type userTableSettingsService struct{}

func init() {
	service.RegisterUserTableSettings(&userTableSettingsService{})
}

func (s *userTableSettingsService) Get(ctx context.Context, req *v1.UserTableSettingGetReq) (*v1.UserTableSettingGetRes, error) {
	var item *v1.UserTableSettingItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		userID := reqctx.UserID(ctx)

		row, err := dbkit.Model(ctx, "tbl_user_table_setting").
			Where("tenant_id", tenantID).
			Where("user_id", userID).
			Where("table_key", req.TableKey).
			One()
		if err != nil {
			return fmt.Errorf("query user table setting: %w", err)
		}
		if row.IsEmpty() {
			return nil
		}

		var visibleCols []string
		var hiddenCols []string
		var colOrder []string

		_ = json.Unmarshal([]byte(row["visible_columns"].String()), &visibleCols)
		_ = json.Unmarshal([]byte(row["hidden_columns"].String()), &hiddenCols)
		_ = json.Unmarshal([]byte(row["column_order"].String()), &colOrder)

		if visibleCols == nil {
			visibleCols = []string{}
		}
		if hiddenCols == nil {
			hiddenCols = []string{}
		}
		if colOrder == nil {
			colOrder = []string{}
		}

		item = &v1.UserTableSettingItem{
			TableKey:       row["table_key"].String(),
			VisibleColumns: visibleCols,
			HiddenColumns:  hiddenCols,
			ColumnOrder:    colOrder,
			PageSize:       row["page_size"].Int(),
			UpdatedAt:      row["updated_at"].String(),
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.UserTableSettingGetRes{Data: item}, nil
}

func (s *userTableSettingsService) Put(ctx context.Context, req *v1.UserTableSettingPutReq) (*v1.UserTableSettingPutRes, error) {
	var outItem *v1.UserTableSettingItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		userID := reqctx.UserID(ctx)

		visibleJSON, err := json.Marshal(req.VisibleColumns)
		if err != nil {
			visibleJSON = []byte("[]")
		}
		hiddenJSON, err := json.Marshal(req.HiddenColumns)
		if err != nil {
			hiddenJSON = []byte("[]")
		}
		orderJSON, err := json.Marshal(req.ColumnOrder)
		if err != nil {
			orderJSON = []byte("[]")
		}

		pageSize := req.PageSize
		if pageSize <= 0 {
			pageSize = 50
		}

		now := gtime.Now()
		data := g.Map{
			"tenant_id":       tenantID,
			"user_id":         userID,
			"table_key":       req.TableKey,
			"visible_columns": string(visibleJSON),
			"hidden_columns":  string(hiddenJSON),
			"column_order":    string(orderJSON),
			"page_size":       pageSize,
			"updated_at":      now,
		}

		// Save / upsert on conflict
		_, err = dbkit.Model(ctx, "tbl_user_table_setting").
			Data(data).
			OnConflict("tenant_id, user_id, table_key").
			Save()
		if err != nil {
			return fmt.Errorf("save user table setting: %w", err)
		}

		outItem = &v1.UserTableSettingItem{
			TableKey:       req.TableKey,
			VisibleColumns: req.VisibleColumns,
			HiddenColumns:  req.HiddenColumns,
			ColumnOrder:    req.ColumnOrder,
			PageSize:       pageSize,
			UpdatedAt:      now.String(),
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.UserTableSettingPutRes{Data: outItem}, nil
}

func (s *userTableSettingsService) Delete(ctx context.Context, req *v1.UserTableSettingDeleteReq) (*v1.UserTableSettingDeleteRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		userID := reqctx.UserID(ctx)

		_, err := dbkit.Model(ctx, "tbl_user_table_setting").
			Where("tenant_id", tenantID).
			Where("user_id", userID).
			Where("table_key", req.TableKey).
			Delete()
		if err != nil {
			return fmt.Errorf("delete user table setting: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.UserTableSettingDeleteRes{Success: true}, nil
}
