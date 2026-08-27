package workforce

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/audit"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

func (s *positionCompensationService) EmployeeUnionList(ctx context.Context, req *v1.EmployeeUnionListReq) (*v1.EmployeeUnionListRes, error) {
	var items []v1.EmployeeUnionItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureEmployeeVisible(ctx, req.ID); err != nil {
			return apierr.NotFound(err.Error())
		}
		rows, err := dbkit.Model(ctx, "tbl_employee_union").Where("employee_id", req.ID).All()
		if err != nil {
			return fmt.Errorf("employee unions: %w", err)
		}
		unionIDs := make([]string, 0, len(rows))
		for _, row := range rows {
			unionIDs = append(unionIDs, row["union_id"].String())
		}
		refs, err := LookupRefs(ctx, "tbl_union", "name", "", unionIDs)
		if err != nil {
			return err
		}
		for _, row := range rows {
			items = append(items, v1.EmployeeUnionItem{
				ID:           row["id"].String(),
				Union:        refOptional(refs, row["union_id"].String()),
				DateOfJoined: row["date_of_joined"].String(),
				IsActive:     row["dis_active"].Bool(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.EmployeeUnionListRes{Data: items}, nil
}

func (s *positionCompensationService) EmployeeUnionCreate(ctx context.Context, req *v1.EmployeeUnionCreateReq) (*v1.EmployeeUnionCreateRes, error) {
	id := uuid.NewString()
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureEmployeeVisible(ctx, req.ID); err != nil {
			return apierr.NotFound(err.Error())
		}
		_, err := dbkit.Model(ctx, "tbl_employee_union").Data(g.Map{
			"id":             id,
			"employee_id":    req.ID,
			"union_id":       req.UnionID,
			"date_of_joined": nullableString(req.DateOfJoined),
			"dis_active":     true,
			"tenant_id":      reqctx.TenantID(ctx),
		}).Insert()
		if err != nil {
			return fmt.Errorf("add union membership: %w", err)
		}
		return audit.LogRecordAction(ctx, req.ID, consts.AuditActionUpdate,
			fmt.Sprintf("union membership added: id=%s union_id=%s", id, req.UnionID))
	})
	if err != nil {
		return nil, err
	}
	return &v1.EmployeeUnionCreateRes{ID: id}, nil
}

func (s *positionCompensationService) EmployeeUnionPatch(ctx context.Context, req *v1.EmployeeUnionPatchReq) (*v1.EmployeeUnionPatchRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if req.IsActive == nil {
			return apierr.Validation("no fields to update")
		}
		before, err := dbkit.Model(ctx, "tbl_employee_union").
			Where("id", req.MembershipID).Where("employee_id", req.ID).One()
		if err != nil {
			return fmt.Errorf("union patch: load current: %w", err)
		}
		if before.IsEmpty() {
			return apierr.NotFound("union membership not found")
		}
		if _, err := dbkit.Model(ctx, "tbl_employee_union").Where("id", req.MembershipID).Where("employee_id", req.ID).
			Data(g.Map{"dis_active": *req.IsActive}).Update(); err != nil {
			return err
		}
		return audit.DiffAndLog(ctx, req.ID,
			map[string]any{"union.is_active": before["dis_active"].String()},
			map[string]any{"union.is_active": *req.IsActive},
			"membership_id="+req.MembershipID)
	})
	if err != nil {
		return nil, err
	}
	return &v1.EmployeeUnionPatchRes{ID: req.MembershipID}, nil
}

func (s *positionCompensationService) UnionList(ctx context.Context, req *v1.UnionListReq) (*v1.UnionListRes, error) {
	var items []v1.UnionListItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		rows, err := dbkit.Model(ctx, "tbl_union").All()
		if err != nil {
			return fmt.Errorf("union list: %w", err)
		}
		for _, row := range rows {
			items = append(items, v1.UnionListItem{
				ID:            row["id"].String(),
				Name:          row["name"].String(),
				OtherName:     row["other_name"].String(),
				LocalNo:       row["local_no"].String(),
				ContributeFee: row["contribute_fee"].Float64(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.UnionListRes{Data: items}, nil
}
