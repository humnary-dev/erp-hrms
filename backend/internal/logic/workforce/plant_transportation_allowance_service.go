package workforce

import (
	"context"
	"fmt"
	"time"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

// plantTransportationAllowanceService mirrors plantPayrollCurrencyService's effective-dated
// close-current/insert-new pattern — see plant_payroll_currency_service.go, the template this was
// copied from. Unlike that table, this one is genuinely new (todos/Plant_Settings_Policy_Groups_backend.md
// Phase 2): no existing calc engine reads it yet (MOD-04 isn't built), and the "new vs. old
// employee" split that determines whether the half-allowance rule even applies is deliberately not
// modeled here — only the amount and the working-day threshold are stored.
//
// Unlike the template it was copied from, every method here wraps its dbkit.Model calls (including
// resolvePlant, which itself just calls dbkit.Model with no transaction of its own) in
// dbkit.Transaction. Without it, the RLS session var (app.current_tenant) never gets set and
// FORCE ROW LEVEL SECURITY on `plants`/this table silently returns zero rows for every query — the
// exact bug internal/logic/settings/settings_policy.go's own doc comment describes fixing across
// all 20 of its methods. plant_payroll_currency_service.go and plant_registration_service.go's
// resolvePlant callers still have this bug (no integration test ever exercised them against a real
// Postgres to catch it); not fixed here since it's outside this task's scope, but flagged.
type plantTransportationAllowanceService struct{}

func init() {
	service.RegisterPlantTransportationAllowance(&plantTransportationAllowanceService{})
}

const defaultNormalWorkingDayThreshold = 13

func (s *plantTransportationAllowanceService) Get(ctx context.Context, req *v1.PlantTransportationAllowanceGetReq) (*v1.PlantTransportationAllowanceGetRes, error) {
	res := &v1.PlantTransportationAllowanceGetRes{}
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		plant, err := resolvePlant(ctx, tenantID, req.PlantID)
		if err != nil {
			return err
		}
		realPlantID := plant["id"].String()
		res.PlantID = realPlantID

		row, err := dbkit.Model(ctx, "plant_transportation_allowance_setting").
			Where("plant_id", realPlantID).
			Where("tenant_id", tenantID).
			WhereNull("valid_to").
			One()
		if err != nil {
			return fmt.Errorf("load plant transportation allowance: %w", err)
		}
		if row.IsEmpty() {
			return nil
		}

		res.ID = row["id"].String()
		res.TransportationAmount = row["transportation_amount"].Float64()
		res.NormalWorkingDayThreshold = row["normal_working_day_threshold"].Int()
		res.ValidFrom = row["valid_from"].String()
		res.ChangeReason = row["change_reason"].String()
		res.CreatedAt = row["created_at"].String()
		return nil
	})
	if err != nil {
		return nil, err
	}
	return res, nil
}

func (s *plantTransportationAllowanceService) Put(ctx context.Context, req *v1.PlantTransportationAllowancePutReq) (*v1.PlantTransportationAllowancePutRes, error) {
	threshold := req.NormalWorkingDayThreshold
	if threshold == 0 {
		threshold = defaultNormalWorkingDayThreshold
	}
	validFrom := parseDateOrNow(req.ValidFrom)

	newID := uuid.New().String()
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		plant, err := resolvePlant(ctx, tenantID, req.PlantID)
		if err != nil {
			return err
		}
		realPlantID := plant["id"].String()

		current, err := dbkit.Model(ctx, "plant_transportation_allowance_setting").
			Where("plant_id", realPlantID).
			Where("tenant_id", tenantID).
			WhereNull("valid_to").
			One()
		if err != nil {
			return fmt.Errorf("load current plant transportation allowance: %w", err)
		}

		if !current.IsEmpty() {
			// Same effective-dating conflict rule plant_payroll_currency_service.go uses: the new
			// valid_from must strictly extend the timeline forward.
			//
			// Deliberately NOT current["valid_from"].Time(): Postgres returns a DATE column as a
			// bare "2026-01-01" string (confirmed against a real testcontainer, not assumed), and
			// GoFrame's gconv.Time() parses a zone-less string in the server's *local* timezone —
			// on a non-UTC host (this one runs +07:00) that silently shifts the instant by the UTC
			// offset, making a same-day resubmission compare as "before" the current row and skip
			// the conflict check entirely. Parsing the string with the same UTC-defaulting
			// time.Parse used for `validFrom` keeps both sides of the comparison in the same
			// timezone. plant_payroll_currency_service.go's Put has this exact same bug, unfixed —
			// out of scope here, flagged in the backend task doc.
			currentValidFrom, err := time.Parse("2006-01-02", current["valid_from"].String())
			if err != nil {
				return fmt.Errorf("parse current valid_from: %w", err)
			}
			if !currentValidFrom.Before(validFrom) {
				return apierr.Conflict("a transportation allowance setting effective on or after this date already exists")
			}
			closeDate := validFrom.AddDate(0, 0, -1)
			if _, err := dbkit.Model(ctx, "plant_transportation_allowance_setting").
				Where("id", current["id"].String()).
				Data(g.Map{"valid_to": closeDate}).
				Update(); err != nil {
				return fmt.Errorf("close previous plant transportation allowance row: %w", err)
			}
		}

		insertData := g.Map{
			"id":                           newID,
			"plant_id":                     realPlantID,
			"tenant_id":                    tenantID,
			"transportation_amount":        req.TransportationAmount,
			"normal_working_day_threshold": threshold,
			"valid_from":                   validFrom,
			"change_reason":                nullableString(req.ChangeReason),
			"created_at":                   nowSQL(),
			"created_by":                   reqctx.UserID(ctx),
		}
		if _, err := dbkit.Model(ctx, "plant_transportation_allowance_setting").Data(insertData).Insert(); err != nil {
			return fmt.Errorf("insert plant transportation allowance: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.PlantTransportationAllowancePutRes{ID: newID}, nil
}

func (s *plantTransportationAllowanceService) History(ctx context.Context, req *v1.PlantTransportationAllowanceHistoryGetReq) (*v1.PlantTransportationAllowanceHistoryGetRes, error) {
	items := make([]v1.PlantTransportationAllowanceHistoryItem, 0)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		plant, err := resolvePlant(ctx, tenantID, req.PlantID)
		if err != nil {
			return err
		}
		realPlantID := plant["id"].String()

		rows, err := dbkit.Model(ctx, "plant_transportation_allowance_setting").
			Where("plant_id", realPlantID).
			Where("tenant_id", tenantID).
			OrderDesc("valid_from").
			All()
		if err != nil {
			return fmt.Errorf("load plant transportation allowance history: %w", err)
		}

		for _, row := range rows {
			items = append(items, v1.PlantTransportationAllowanceHistoryItem{
				ID:                        row["id"].String(),
				PlantID:                   realPlantID,
				TransportationAmount:      row["transportation_amount"].Float64(),
				NormalWorkingDayThreshold: row["normal_working_day_threshold"].Int(),
				ValidFrom:                 row["valid_from"].String(),
				ChangeReason:              row["change_reason"].String(),
				CreatedAt:                 row["created_at"].String(),
				ValidTo:                   row["valid_to"].String(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.PlantTransportationAllowanceHistoryGetRes{Items: items}, nil
}
