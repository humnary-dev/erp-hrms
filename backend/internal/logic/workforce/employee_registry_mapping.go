package workforce

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/database/gdb"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
)

// refSpec names a column on `employees` and where it points, for the batch ref-lookup pass every
// list/detail response runs before assembling its DTOs.
type refSpec struct {
	column  string
	table   string
	nameCol string
	codeCol string
}

var employeeRefSpecs = []refSpec{
	{"department_id", "departments", "name", "code"},
	{"plant_id", "plants", "name", "code"},
	{"line_id", "production_lines", "name", "code"},
	{"shift_id", "tbl_shift", "name", "code"},
	{"grade_id", "tbl_grade", "name", ""},
	{"position_id", "tbl_position", "name", ""},
	{"employment_contract_id", "tbl_employment_contract", "name", "code"},
	{"created_by", "users", "full_name", "email"},
}

func toRefBrief(r *RefBrief) *v1.RefBrief {
	if r == nil {
		return nil
	}
	return &v1.RefBrief{ID: r.ID, Name: r.Name, Code: r.Code, OtherName: r.OtherName}
}

// loadCostCentersByDept batch-fetches each department's cost center for a page of employee rows.
// employees has no direct cost_center_id FK — cost_centers.department_id is the only link, and
// it's nullable/non-unique (a cost center can span departments), so this takes the first active
// match per department rather than assuming a strict 1:1 relationship.
func loadCostCentersByDept(ctx context.Context, rows gdb.Result) (map[string]RefBrief, error) {
	deptIDs := make([]string, 0, len(rows))
	for _, row := range rows {
		deptIDs = append(deptIDs, row["department_id"].String())
	}
	unique := dedupeNonEmpty(deptIDs)
	out := make(map[string]RefBrief, len(unique))
	if len(unique) == 0 {
		return out, nil
	}
	ccRows, err := dbkit.Model(ctx, "cost_centers").
		Fields("id", "department_id", "name", "code").
		WhereIn("department_id", unique).
		Where("is_active", true).
		All()
	if err != nil {
		return nil, fmt.Errorf("load cost centers by department: %w", err)
	}
	for _, row := range ccRows {
		deptID := row["department_id"].String()
		if _, exists := out[deptID]; exists {
			continue // first active cost center wins when a department has more than one
		}
		out[deptID] = RefBrief{ID: row["id"].String(), Name: row["name"].String(), Code: row["code"].String()}
	}
	return out, nil
}

// loadEmployeeRefs runs one LookupRefs call per refSpec across every row, returning
// spec.column -> (row's FK value -> RefBrief). Shared by both List (many rows) and Get (one row)
// so there's a single place that knows which columns point at which reference tables.
func loadEmployeeRefs(ctx context.Context, rows gdb.Result) (map[string]map[string]RefBrief, error) {
	out := make(map[string]map[string]RefBrief, len(employeeRefSpecs))
	for _, spec := range employeeRefSpecs {
		ids := make([]string, 0, len(rows))
		for _, row := range rows {
			ids = append(ids, row[spec.column].String())
		}
		refs, err := LookupRefs(ctx, spec.table, spec.nameCol, spec.codeCol, ids)
		if err != nil {
			return nil, fmt.Errorf("load refs for %s: %w", spec.column, err)
		}
		out[spec.column] = refs
	}
	return out, nil
}

func refFor(refsByColumn map[string]map[string]RefBrief, column, id string) *v1.RefBrief {
	if id == "" {
		return nil
	}
	r, ok := refsByColumn[column][id]
	if !ok {
		return nil
	}
	return toRefBrief(&r)
}

func mapEmployeeListItems(ctx context.Context, rows gdb.Result) ([]v1.EmployeeListItem, error) {
	refs, err := loadEmployeeRefs(ctx, rows)
	if err != nil {
		return nil, err
	}
	costCentersByDept, err := loadCostCentersByDept(ctx, rows)
	if err != nil {
		return nil, err
	}
	items := make([]v1.EmployeeListItem, 0, len(rows))
	for _, row := range rows {
		deptID := row["department_id"].String()
		var costCenter *v1.RefBrief
		if cc, ok := costCentersByDept[deptID]; ok {
			costCenter = toRefBrief(&cc)
		}
		items = append(items, v1.EmployeeListItem{
			ID:                       row["id"].String(),
			EmpCode:                  row["emp_code"].String(),
			BadgeNo:                  row["badge_no"].String(),
			FullName:                 row["full_name"].String(),
			PreferredName:            row["preferred_name"].String(),
			Gender:                   row["gender"].String(),
			DateOfBirth:              row["date_of_birth"].String(),
			State:                    row["state"].String(),
			City:                     row["city"].String(),
			Department:               refFor(refs, "department_id", deptID),
			Plant:                    refFor(refs, "plant_id", row["plant_id"].String()),
			Line:                     refFor(refs, "line_id", row["line_id"].String()),
			CostCenter:               costCenter,
			Shift:                    refFor(refs, "shift_id", row["shift_id"].String()),
			Grade:                    refFor(refs, "grade_id", row["grade_id"].String()),
			Position:                 refFor(refs, "position_id", row["position_id"].String()),
			EmploymentContract:       refFor(refs, "employment_contract_id", row["employment_contract_id"].String()),
			BasicWageMonthly:         row["basic_wage_monthly"].Float64(),
			OvertimeBasicWageMonthly: row["overtime_basic_wage_monthly"].Float64(),
			EmployeeStatus:           row["employee_status"].String(),
			JoinDate:                 row["join_date"].String(),
			BiometricEnrolled:        row["biometric_enrolled"].Bool(),
			PhotoURL:                 row["photo_url"].String(),
			MobilePrimary:            row["mobile_primary"].String(),
			NssfNo:                   row["nssf_no"].String(),
			CreatedBy:                row["created_by"].String(),
			CreatedByUser:            refFor(refs, "created_by", row["created_by"].String()),
			CreatedAt:                row["created_at"].String(),
			UpdatedAt:                row["updated_at"].String(),
		})
	}
	return items, nil
}

func mapEmployeeDetail(ctx context.Context, row gdb.Record) (*v1.EmployeeDetail, error) {
	rows := gdb.Result{row}
	items, err := mapEmployeeListItems(ctx, rows)
	if err != nil {
		return nil, err
	}

	var nationality *v1.RefBrief
	if nid := row["nationality_id"].String(); nid != "" {
		refs, err := LookupRefs(ctx, "tbl_nationality", "name", "iso_code", []string{nid})
		if err != nil {
			return nil, err
		}
		if r, ok := refs[nid]; ok {
			nationality = toRefBrief(&r)
		}
	}

	var reportsTo *v1.RefBrief
	if rid := row["reports_to_id"].String(); rid != "" {
		refs, err := LookupRefs(ctx, "employees", "full_name", "emp_code", []string{rid})
		if err != nil {
			return nil, err
		}
		if r, ok := refs[rid]; ok {
			reportsTo = toRefBrief(&r)
		}
	}

	skillBonus, positionBonus, _ := loadActiveBonuses(ctx, row["id"].String())

	var latestContract *v1.EmployeeContractBrief
	contractRow, err := dbkit.Model(ctx, "tbl_employee_contract").
		Where("employee_id", row["id"].String()).
		OrderDesc("contract_from").
		OrderDesc("created_at").
		One()
	if err == nil && !contractRow.IsEmpty() {
		typeID := contractRow["employment_contract_id"].String()
		var contractRef *v1.RefBrief
		if typeID != "" {
			if typeRow, err := dbkit.Model(ctx, "tbl_employment_contract").Where("id", typeID).One(); err == nil && !typeRow.IsEmpty() {
				contractRef = &v1.RefBrief{
					ID:        typeRow["id"].String(),
					Name:      typeRow["name"].String(),
					Code:      typeRow["code"].String(),
					OtherName: typeRow["other_name"].String(),
				}
			}
		}
		otherName := contractRow["other_name"].String()
		if otherName == "" && contractRef != nil {
			otherName = contractRef.OtherName
		}
		latestContract = &v1.EmployeeContractBrief{
			ID:                 contractRow["id"].String(),
			EmploymentContract: contractRef,
			ContractFrom:       contractRow["contract_from"].String(),
			ContractTo:         contractRow["contract_to"].String(),
			Duration:           contractRow["duration"].Int(),
			Status:             contractRow["status"].String(),
			BasicSalary:        contractRow["basic_salary"].Float64(),
			OtherName:          otherName,
		}
	}

	return &v1.EmployeeDetail{
		EmployeeListItem:             items[0],
		PreferredName:                row["preferred_name"].String(),
		DateOfBirth:                  row["date_of_birth"].String(),
		Gender:                       row["gender"].String(),
		BloodType:                    row["blood_type"].String(),
		NationalID:                   row["national_id"].String(),
		NationalIDExpiry:             row["national_id_expiry"].String(),
		PlaceOfBirth:                 row["place_of_birth"].String(),
		MobileSecondary:              row["mobile_secondary"].String(),
		EmergencyContactName:         row["emergency_contact_name"].String(),
		EmergencyContactMobile:       row["emergency_contact_mobile"].String(),
		AddressLine1:                 row["address_line1"].String(),
		AddressLine2:                 row["address_line2"].String(),
		City:                         row["city"].String(),
		State:                        row["state"].String(),
		PostalCode:                   row["postal_code"].String(),
		Nationality:                  nationality,
		BasicWageMonthly:             row["basic_wage_monthly"].Float64(),
		OvertimeBasicWageMonthly:     row["overtime_basic_wage_monthly"].Float64(),
		PositionBonus:                positionBonus,
		SkillBonus:                   skillBonus,
		ProbationEndDate:             row["probation_end_date"].String(),
		LaborBookNo:                  row["labor_book_no"].String(),
		PayFrequency:                 row["pay_frequency"].String(),
		Currency:                     row["currency"].String(),
		ReportsTo:                    reportsTo,
		HazardousDutyFlag:            row["hazardous_duty_flag"].Bool(),
		BiometricMethod:              row["biometric_method"].String(),
		IsArchived:                   row["is_archived"].Bool(),
		NssfNo:                       row["nssf_no"].String(),
		MaritalStatus:                row["marital_status"].String(),
		EmergencyContactRelationship: row["emergency_contact_relationship"].String(),
		IsNonExpat:                   row["is_non_expat"].Bool(),
		EducationSchoolName:          row["education_school_name"].String(),
		EducationDegree:              row["education_degree"].String(),
		EducationFieldOfStudy:        row["education_field_of_study"].String(),
		EducationGraduationDate:      row["education_graduation_date"].String(),
		LatestContract:               latestContract,
	}, nil
}
