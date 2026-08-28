package workforce

import (
	"context"
	"fmt"
	"time"

	"github.com/gogf/gf/v2/database/gdb"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
)

type employeeFamilyBoardFilters struct {
	FamilyType        string
	TaxDependent      string
	AgeMin            int
	AgeMax            int
	UnderCutoff       bool
	ExceedsCutoffOnly bool
	Search            string
	EmployeeIDs       []string
}

var employeeFamilyBoardListColumns = []string{
	"ef.id",
	"ef.employee_id",
	"ef.family_type",
	"ef.name",
	"ef.other_name",
	"ef.date_of_birth",
	"ef.is_living_together",
	"ef.is_tax_dependent",
	"e.emp_code",
	"e.full_name",
	"e.preferred_name",
	"e.department_id",
	"e.plant_id",
	plantChildTaxDependentMaxAgeSQLExpr() + " AS tax_dependent_max_age",
}

func applyEmployeeFamilyBoardFilters(ctx context.Context, f employeeFamilyBoardFilters) *gdb.Model {
	base := dbkit.Model(ctx, "tbl_employee_family ef").
		InnerJoin("employees e", "e.id = ef.employee_id").
		LeftJoin("plant_child_tax_dependent_setting pctds", "pctds.plant_id = e.plant_id AND pctds.tenant_id = e.tenant_id").
		Where("e.is_archived", false)
	base = dbkit.ScopeEmployeeOwned(ctx, base, "ef.employee_id")

	if f.FamilyType != "" {
		base = base.Where("ef.family_type", f.FamilyType)
	}
	switch f.TaxDependent {
	case "true":
		base = base.Where("ef.is_tax_dependent", true)
	case "false":
		base = base.Where("ef.is_tax_dependent", false)
	}
	if f.AgeMin > 0 {
		base = base.Where("ef.date_of_birth IS NOT NULL AND "+familyMemberAgeSQL+" >= ?", f.AgeMin)
	}
	if f.AgeMax > 0 {
		base = base.Where("ef.date_of_birth IS NOT NULL AND "+familyMemberAgeSQL+" <= ?", f.AgeMax)
	}
	if f.UnderCutoff {
		base = base.Where(
			"ef.date_of_birth IS NOT NULL AND "+familyMemberAgeSQL+" < "+plantChildTaxDependentMaxAgeSQLExpr(),
		)
	}
	if f.ExceedsCutoffOnly {
		base = base.Where("ef.family_type", "CHILD").
			Where("ef.is_tax_dependent", true).
			Where("ef.date_of_birth IS NOT NULL").
			Where(familyMemberAgeSQL + " >= " + plantChildTaxDependentMaxAgeSQLExpr())
	}
	if len(f.EmployeeIDs) > 0 {
		base = base.WhereIn("ef.employee_id", f.EmployeeIDs)
	}
	if f.Search != "" {
		like := "%" + f.Search + "%"
		base = base.Where("(e.full_name ILIKE ? OR e.emp_code ILIKE ? OR e.badge_no ILIKE ? OR ef.name ILIKE ? OR ef.other_name ILIKE ?)",
			like, like, like, like, like)
	}
	return base
}

func mapEmployeeFamilyBoardListRows(ctx context.Context, rows gdb.Result) ([]v1.EmployeeFamilyBoardListItem, error) {
	deptRefs, err := LookupRefs(ctx, "departments", "name", "code", collectColumn(rows, "department_id"))
	if err != nil {
		return nil, err
	}
	plantRefs, err := LookupRefs(ctx, "plants", "name", "code", collectColumn(rows, "plant_id"))
	if err != nil {
		return nil, err
	}

	now := time.Now()
	items := make([]v1.EmployeeFamilyBoardListItem, 0, len(rows))
	for _, row := range rows {
		dob := row["date_of_birth"].String()
		maxAge := row["tax_dependent_max_age"].Int()
		if maxAge == 0 {
			maxAge = DefaultChildTaxDependentMaxAge
		}
		age := ageFromDateOfBirth(dob, now)
		familyType := row["family_type"].String()
		isTaxDependent := row["is_tax_dependent"].Bool()
		items = append(items, v1.EmployeeFamilyBoardListItem{
			ID:                 row["id"].String(),
			EmployeeID:         row["employee_id"].String(),
			EmpCode:            row["emp_code"].String(),
			FullName:           row["full_name"].String(),
			PreferredName:      row["preferred_name"].String(),
			Department:         refOptional(deptRefs, row["department_id"].String()),
			Plant:              refOptional(plantRefs, row["plant_id"].String()),
			FamilyType:         familyType,
			Name:               row["name"].String(),
			OtherName:          row["other_name"].String(),
			DateOfBirth:        dob,
			Age:                age,
			IsLivingTogether:   row["is_living_together"].Bool(),
			IsTaxDependent:     isTaxDependent,
			TaxDependentMaxAge: maxAge,
			ExceedsAgeCutoff:   exceedsChildTaxDependentMaxAge(familyType, isTaxDependent, age, maxAge),
		})
	}
	return items, nil
}

func (s *positionCompensationService) EmployeeFamilyBoardList(ctx context.Context, req *v1.EmployeeFamilyBoardListReq) (*v1.EmployeeFamilyBoardListRes, error) {
	page := req.Page
	if page < 1 {
		page = 1
	}
	pageSize := req.PageSize
	if pageSize < 1 {
		pageSize = 50
	}
	if pageSize > 200 {
		pageSize = 200
	}

	filters := employeeFamilyBoardFilters{
		FamilyType:        req.FamilyType,
		TaxDependent:      req.TaxDependent,
		AgeMin:            req.AgeMin,
		AgeMax:            req.AgeMax,
		UnderCutoff:       req.UnderCutoff,
		ExceedsCutoffOnly: req.ExceedsCutoffOnly,
		Search:            req.Search,
	}

	var (
		total int
		items []v1.EmployeeFamilyBoardListItem
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := applyEmployeeFamilyBoardFilters(ctx, filters)

		cnt, err := base.Clone().Count()
		if err != nil {
			return fmt.Errorf("count employee family board: %w", err)
		}
		total = cnt

		rows, err := base.
			Fields(employeeFamilyBoardListColumns).
			OrderAsc("e.emp_code").
			OrderAsc("ef.family_type").
			OrderAsc("ef.name").
			Page(page, pageSize).
			All()
		if err != nil {
			return fmt.Errorf("list employee family board: %w", err)
		}

		mapped, err := mapEmployeeFamilyBoardListRows(ctx, rows)
		if err != nil {
			return err
		}
		items = mapped
		return nil
	})
	if err != nil {
		return nil, err
	}

	return &v1.EmployeeFamilyBoardListRes{
		Data: items,
		Page: v1.NewPageMeta(page, pageSize, total),
	}, nil
}
