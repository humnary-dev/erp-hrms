package workforce

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type plantPayrollCurrencyService struct{}

func init() {
	service.RegisterPlantPayrollCurrency(&plantPayrollCurrencyService{})
}

func (s *plantPayrollCurrencyService) Get(ctx context.Context, req *v1.PlantPayrollCurrencyGetReq) (*v1.PlantPayrollCurrencyGetRes, error) {
	tenantID := reqctx.TenantID(ctx)
	plant, err := resolvePlant(ctx, tenantID, req.PlantID)
	if err != nil {
		return nil, err
	}
	realPlantID := plant["id"].String()

	row, err := dbkit.Model(ctx, "plant_payroll_currency_setting").
		Where("plant_id", realPlantID).
		Where("tenant_id", tenantID).
		WhereNull("valid_to").
		One()
	if err != nil {
		return nil, fmt.Errorf("load plant payroll currency: %w", err)
	}
	if row.IsEmpty() {
		return &v1.PlantPayrollCurrencyGetRes{PlantID: realPlantID}, nil
	}

	return &v1.PlantPayrollCurrencyGetRes{
		ID:                row["id"].String(),
		PlantID:           realPlantID,
		PrimaryCurrency:   row["primary_currency"].String(),
		SecondaryCurrency: row["secondary_currency"].String(),
		ExchangeRate:      row["exchange_rate"].Float64(),
		ValidFrom:         row["valid_from"].String(),
		ChangeReason:      row["change_reason"].String(),
		CreatedAt:         row["created_at"].String(),
	}, nil
}

func (s *plantPayrollCurrencyService) Put(ctx context.Context, req *v1.PlantPayrollCurrencyPutReq) (*v1.PlantPayrollCurrencyPutRes, error) {
	if req.PrimaryCurrency == req.SecondaryCurrency {
		return nil, apierr.Validation("primary_currency and secondary_currency must differ")
	}

	tenantID := reqctx.TenantID(ctx)
	plant, err := resolvePlant(ctx, tenantID, req.PlantID)
	if err != nil {
		return nil, err
	}
	realPlantID := plant["id"].String()

	validFrom := parseDateOrNow(req.ValidFrom)

	current, err := dbkit.Model(ctx, "plant_payroll_currency_setting").
		Where("plant_id", realPlantID).
		Where("tenant_id", tenantID).
		WhereNull("valid_to").
		One()
	if err != nil {
		return nil, fmt.Errorf("load current plant payroll currency: %w", err)
	}

	if !current.IsEmpty() {
		// Effective-dating requires the new row to strictly extend the timeline forward — a
		// new valid_from on or before the row it would close can't be closed a day earlier
		// without going negative, so it's rejected as a conflict rather than silently reordered.
		if !current["valid_from"].Time().Before(validFrom) {
			return nil, apierr.Conflict("a payroll currency setting effective on or after this date already exists")
		}
		closeDate := validFrom.AddDate(0, 0, -1)
		if _, err := dbkit.Model(ctx, "plant_payroll_currency_setting").
			Where("id", current["id"].String()).
			Data(g.Map{"valid_to": closeDate}).
			Update(); err != nil {
			return nil, fmt.Errorf("close previous plant payroll currency row: %w", err)
		}
	}

	newID := uuid.New().String()
	insertData := g.Map{
		"id":                 newID,
		"plant_id":           realPlantID,
		"tenant_id":          tenantID,
		"primary_currency":   req.PrimaryCurrency,
		"secondary_currency": req.SecondaryCurrency,
		"exchange_rate":      req.ExchangeRate,
		"valid_from":         validFrom,
		"change_reason":      nullableString(req.ChangeReason),
		"created_at":         nowSQL(),
		"created_by":         reqctx.UserID(ctx),
	}
	if _, err := dbkit.Model(ctx, "plant_payroll_currency_setting").Data(insertData).Insert(); err != nil {
		return nil, fmt.Errorf("insert plant payroll currency: %w", err)
	}

	return &v1.PlantPayrollCurrencyPutRes{ID: newID}, nil
}

func (s *plantPayrollCurrencyService) History(ctx context.Context, req *v1.PlantPayrollCurrencyHistoryGetReq) (*v1.PlantPayrollCurrencyHistoryGetRes, error) {
	tenantID := reqctx.TenantID(ctx)
	plant, err := resolvePlant(ctx, tenantID, req.PlantID)
	if err != nil {
		return nil, err
	}
	realPlantID := plant["id"].String()

	rows, err := dbkit.Model(ctx, "plant_payroll_currency_setting").
		Where("plant_id", realPlantID).
		Where("tenant_id", tenantID).
		OrderDesc("valid_from").
		All()
	if err != nil {
		return nil, fmt.Errorf("load plant payroll currency history: %w", err)
	}

	items := make([]v1.PlantPayrollCurrencyHistoryItem, 0, len(rows))
	for _, row := range rows {
		items = append(items, v1.PlantPayrollCurrencyHistoryItem{
			ID:                row["id"].String(),
			PlantID:           realPlantID,
			PrimaryCurrency:   row["primary_currency"].String(),
			SecondaryCurrency: row["secondary_currency"].String(),
			ExchangeRate:      row["exchange_rate"].Float64(),
			ValidFrom:         row["valid_from"].String(),
			ChangeReason:      row["change_reason"].String(),
			CreatedAt:         row["created_at"].String(),
			ValidTo:           row["valid_to"].String(),
		})
	}

	return &v1.PlantPayrollCurrencyHistoryGetRes{Items: items}, nil
}
