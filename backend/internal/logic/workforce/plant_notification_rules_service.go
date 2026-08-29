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

type plantNotificationRulesService struct{}

func init() {
	service.RegisterPlantNotificationRules(&plantNotificationRulesService{})
}

func defaultPlantNotificationTiming() []*v1.PlantNotificationTimingItem {
	days45 := consts.DefaultDaysBeforeDocumentExpiring
	days15 := consts.DefaultDaysBeforeContractExpiring
	return []*v1.PlantNotificationTimingItem{
		{
			NotificationType: consts.PlantNotificationDocumentExpiring,
			TimingMode:       consts.PlantNotificationTimingDaysBefore,
			DaysBefore:       &days45,
		},
		{
			NotificationType: consts.PlantNotificationEmployeeTerminated,
			TimingMode:       consts.PlantNotificationTimingImmediate,
		},
		{
			NotificationType: consts.PlantNotificationEmployeeCreated,
			TimingMode:       consts.PlantNotificationTimingImmediate,
		},
		{
			NotificationType: consts.PlantNotificationEmployeeJoinDateChanged,
			TimingMode:       consts.PlantNotificationTimingImmediate,
		},
		{
			NotificationType: consts.PlantNotificationEmployeeTransferred,
			TimingMode:       consts.PlantNotificationTimingImmediate,
		},
		{
			NotificationType: consts.PlantNotificationPositionCompensationChanged,
			TimingMode:       consts.PlantNotificationTimingImmediate,
		},
		{
			NotificationType: consts.PlantNotificationProbationContractExpiring,
			TimingMode:       consts.PlantNotificationTimingDaysBefore,
			DaysBefore:       &days15,
		},
		{
			NotificationType: consts.PlantNotificationFDCContractExpiring,
			TimingMode:       consts.PlantNotificationTimingDaysBefore,
			DaysBefore:       &days15,
		},
		{
			NotificationType: consts.PlantNotificationUDCContractExpiring,
			TimingMode:       consts.PlantNotificationTimingDaysBefore,
			DaysBefore:       &days15,
		},
	}
}

func (s *plantNotificationRulesService) Get(ctx context.Context, req *v1.PlantNotificationRulesGetReq) (*v1.PlantNotificationRulesGetRes, error) {
	res := &v1.PlantNotificationRulesGetRes{
		Timing:         defaultPlantNotificationTiming(),
		Rules:          make([]*v1.PlantNotificationRuleItem, 0),
		AvailableTypes: consts.PlantNotificationTypes,
		AvailableRoles: consts.AllRoles,
	}

	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		plant, err := resolvePlant(ctx, tenantID, req.PlantID)
		if err != nil {
			return err
		}
		realPlantID := plant["id"].String()
		res.PlantID = realPlantID

		timingRows, err := dbkit.Model(ctx, "plant_notification_timing").
			Where("plant_id", realPlantID).
			Where("tenant_id", tenantID).
			All()
		if err != nil {
			return fmt.Errorf("load plant notification timing: %w", err)
		}
		if len(timingRows) > 0 {
			timing := make([]*v1.PlantNotificationTimingItem, 0, len(timingRows))
			for _, row := range timingRows {
				item := &v1.PlantNotificationTimingItem{
					NotificationType: row["notification_type"].String(),
					TimingMode:       row["timing_mode"].String(),
				}
				if !row["days_before"].IsEmpty() {
					v := row["days_before"].Int()
					item.DaysBefore = &v
				}
				timing = append(timing, item)
			}
			res.Timing = timing
		}

		ruleRows, err := dbkit.Model(ctx, "plant_notification_rule_setting").
			Where("plant_id", realPlantID).
			Where("tenant_id", tenantID).
			Order("notification_type ASC, role ASC").
			All()
		if err != nil {
			return fmt.Errorf("load plant notification rules: %w", err)
		}
		for _, row := range ruleRows {
			item := &v1.PlantNotificationRuleItem{
				ID:               row["id"].String(),
				NotificationType: row["notification_type"].String(),
				Role:             row["role"].String(),
				IsActive:         row["is_active"].Bool(),
				UpdatedAt:        row["updated_at"].String(),
			}
			if !row["updated_by"].IsEmpty() {
				v := row["updated_by"].String()
				item.UpdatedBy = &v
			}
			res.Rules = append(res.Rules, item)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return res, nil
}

func (s *plantNotificationRulesService) Put(ctx context.Context, req *v1.PlantNotificationRulesPutReq) (*v1.PlantNotificationRulesPutRes, error) {
	res := &v1.PlantNotificationRulesPutRes{Success: true}
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		userID := reqctx.UserID(ctx)
		plant, err := resolvePlant(ctx, tenantID, req.PlantID)
		if err != nil {
			return err
		}
		realPlantID := plant["id"].String()
		res.PlantID = realPlantID
		now := gtime.Now()

		var updatedBy any
		if userID != "" {
			updatedBy = userID
		}

		for _, t := range req.Timing {
			if t.TimingMode == consts.PlantNotificationTimingDaysBefore {
				if t.DaysBefore == nil || *t.DaysBefore < 1 || *t.DaysBefore > 365 {
					return fmt.Errorf("days_before required (1-365) for DAYS_BEFORE timing on %s", t.NotificationType)
				}
			} else if t.DaysBefore != nil {
				return fmt.Errorf("days_before must be null for IMMEDIATE timing on %s", t.NotificationType)
			}

			data := g.Map{
				"id":                uuid.NewString(),
				"tenant_id":         tenantID,
				"plant_id":          realPlantID,
				"notification_type": t.NotificationType,
				"timing_mode":       t.TimingMode,
				"days_before":       t.DaysBefore,
				"updated_at":        now,
				"updated_by":        updatedBy,
			}
			if _, err := dbkit.Model(ctx, "plant_notification_timing").
				Data(data).
				OnConflict("plant_id, notification_type").
				Save(); err != nil {
				return fmt.Errorf("save plant notification timing %s: %w", t.NotificationType, err)
			}
		}

		for _, rule := range req.Rules {
			data := g.Map{
				"id":                uuid.NewString(),
				"tenant_id":         tenantID,
				"plant_id":          realPlantID,
				"notification_type": rule.NotificationType,
				"role":              rule.Role,
				"is_active":         rule.IsActive,
				"updated_at":        now,
				"updated_by":        updatedBy,
			}
			if _, err := dbkit.Model(ctx, "plant_notification_rule_setting").
				Data(data).
				OnConflict("plant_id, notification_type, role").
				Save(); err != nil {
				return fmt.Errorf("save plant notification rule %s/%s: %w", rule.NotificationType, rule.Role, err)
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return res, nil
}
