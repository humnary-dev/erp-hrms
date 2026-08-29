package workforce

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/audit"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/notify"
	"github.com/factoryhrms/hrms-backend/internal/outbox"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/internal/service"
	"github.com/factoryhrms/hrms-backend/utility/crypto"
)

type employeeRegistryService struct{}

func init() {
	service.RegisterEmployeeRegistry(&employeeRegistryService{})
}

var employeeListFields = []string{
	"id", "emp_code", "badge_no", "full_name", "preferred_name", "gender", "date_of_birth",
	"state", "city", "department_id", "plant_id", "line_id", "shift_id", "grade_id",
	"position_id", "employment_contract_id", "basic_wage_monthly", "overtime_basic_wage_monthly",
	"employee_status", "join_date", "biometric_enrolled", "photo_url", "mobile_primary",
	"nssf_no", "created_by", "created_at", "updated_at",
}

// employeeSearchExact hashes a raw search term the same deterministic way national_id_hash/
// mobile_primary_hash/mobile_secondary_hash are populated (crypto.HashForLookup), so it can be
// compared for exact equality against those columns — see dbkit.ListOptions.ExactMatchColumns'
// doc for why an ILIKE can never match those (envelope-encrypted, random nonce per write).
func employeeSearchExact(search string) string {
	if search == "" {
		return ""
	}
	return crypto.HashForLookup(search)
}

func (s *employeeRegistryService) List(ctx context.Context, req *v1.EmployeeListReq) (*v1.EmployeeListRes, error) {
	opts := dbkit.ListOptions{
		SearchColumns:     []string{"full_name", "emp_code", "badge_no", "nssf_no", "preferred_name"},
		ExactMatchColumns: []string{"national_id_hash", "mobile_primary_hash", "mobile_secondary_hash"},
		SortWhitelist:     []string{"full_name", "join_date", "created_at", "emp_code", "badge_no"},
		DefaultSort:       "emp_code asc",
		AllowedFields:     employeeListFields,
		MaxPageSize:       200,
	}
	lister := dbkit.NewLister(dbkit.ListParams{
		Page: req.Page, PageSize: req.PageSize, Sort: req.Sort, Search: req.Search, Fields: req.Fields,
		SearchExact: employeeSearchExact(req.Search),
	}, opts)

	var (
		total int
		rows  gdb.Result
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := dbkit.Model(ctx, "employees").Where("is_archived", false)
		base = dbkit.ScopeEmployees(ctx, base)
		if req.PlantID != "" {
			base = base.Where("plant_id", req.PlantID)
		}
		if req.DepartmentIDs != "" && req.LineIDs != "" {
			deptIDs := strings.Split(req.DepartmentIDs, ",")
			lineIDs := strings.Split(req.LineIDs, ",")
			base = base.Where(
				"(department_id IN (WITH RECURSIVE dt AS (SELECT id FROM departments WHERE id IN (?) UNION ALL SELECT d.id FROM departments d JOIN dt ON d.parent_department_id = dt.id) SELECT id FROM dt) OR line_id IN (?))",
				deptIDs,
				lineIDs,
			)
		} else if req.DepartmentIDs != "" {
			deptIDs := strings.Split(req.DepartmentIDs, ",")
			base = base.Where(
				"department_id IN (WITH RECURSIVE dt AS (SELECT id FROM departments WHERE id IN (?) UNION ALL SELECT d.id FROM departments d JOIN dt ON d.parent_department_id = dt.id) SELECT id FROM dt)",
				deptIDs,
			)
		} else if req.DepartmentID != "" {
			base = base.Where(
				"department_id IN (WITH RECURSIVE dt AS (SELECT id FROM departments WHERE id = ? UNION ALL SELECT d.id FROM departments d JOIN dt ON d.parent_department_id = dt.id) SELECT id FROM dt)",
				req.DepartmentID,
			)
		} else if req.LineIDs != "" {
			base = base.WhereIn("line_id", strings.Split(req.LineIDs, ","))
		}
		if req.EmployeeStatus != "" {
			base = base.Where("employee_status", req.EmployeeStatus)
		}
		if req.ShiftID != "" {
			base = base.Where("shift_id", req.ShiftID)
		}
		if req.GradeID != "" {
			base = base.Where("grade_id", req.GradeID)
		}
		if req.EmployeeType != "" {
			contractID, err := dbkit.Model(ctx, "tbl_employment_contract").Where("code", req.EmployeeType).Value("id")
			if err != nil {
				return fmt.Errorf("resolve employee_type filter: %w", err)
			}
			base = base.Where("employment_contract_id", contractID.String())
		}
		if req.UnionID != "" {
			base = base.Where(
				"id IN (SELECT employee_id FROM tbl_employee_union WHERE union_id = ? AND dis_active = TRUE)",
				req.UnionID,
			)
		}
		if req.TerminationType != "" {
			base = base.Where(
				"id IN (SELECT employee_id FROM tbl_termination WHERE termination_type = ?)",
				req.TerminationType,
			)
		}
		if req.Sex != "" {
			base = base.Where("gender", req.Sex)
		}
		if req.AgeMin > 0 {
			base = base.Where("EXTRACT(YEAR FROM AGE(date_of_birth)) >= ?", req.AgeMin)
		}
		if req.AgeMax > 0 {
			base = base.Where("EXTRACT(YEAR FROM AGE(date_of_birth)) <= ?", req.AgeMax)
		}
		if req.NationalityID != "" {
			base = base.Where("nationality_id", req.NationalityID)
		}
		if req.NssfStatus == "HAS" {
			base = base.Where("nssf_no IS NOT NULL AND nssf_no != ''")
		} else if req.NssfStatus == "NOT_YET" {
			base = base.Where("(nssf_no IS NULL OR nssf_no = '')")
		}
		if req.BankStatus == "HAS" {
			base = base.Where("id IN (SELECT employee_id FROM employee_bank_accounts WHERE is_active = TRUE)")
		} else if req.BankStatus == "NOT_YET" {
			base = base.Where("id NOT IN (SELECT employee_id FROM employee_bank_accounts WHERE is_active = TRUE)")
		}
		if req.EducationDegree != "" {
			base = base.Where("education_degree", req.EducationDegree)
		}
		if req.JoinDateFrom != "" && req.JoinDateTo != "" {
			base = base.Where("join_date >= ? AND join_date <= ?", req.JoinDateFrom, req.JoinDateTo)
		} else if req.JoinDateFrom != "" {
			base = base.Where("join_date >= ?", req.JoinDateFrom)
		} else if req.JoinDateTo != "" {
			base = base.Where("join_date <= ?", req.JoinDateTo)
		}

		cnt, err := lister.Count(base).Count()
		if err != nil {
			return fmt.Errorf("count employees: %w", err)
		}
		total = cnt

		r, err := lister.List(base).All()
		if err != nil {
			return fmt.Errorf("list employees: %w", err)
		}
		rows = r
		return nil
	})
	if err != nil {
		return nil, err
	}

	items, err := mapEmployeeListItems(ctx, rows)
	if err != nil {
		return nil, err
	}

	return &v1.EmployeeListRes{
		Data: items,
		Page: v1.NewPageMeta(req.Page, orDefault(req.PageSize, 50), total),
	}, nil
}

func (s *employeeRegistryService) NextCodePreview(ctx context.Context, req *v1.EmployeeNextCodePreviewReq) (*v1.EmployeeNextCodePreviewRes, error) {
	empCode, err := PeekNext(ctx, req.LineID)
	if err != nil {
		return nil, err
	}
	return &v1.EmployeeNextCodePreviewRes{EmpCode: empCode}, nil
}

func orDefault(v, fallback int) int {
	if v <= 0 {
		return fallback
	}
	return v
}

func (s *employeeRegistryService) Create(ctx context.Context, req *v1.EmployeeCreateReq) (*v1.EmployeeCreateRes, error) {
	var result v1.EmployeeCreateRes

	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		dup, err := CheckDuplicate(ctx, req.NationalID, req.MobilePrimary)
		if err != nil {
			return err
		}
		if dup.NationalIDMatch {
			return apierr.Conflict("national ID matches an existing employee record (" + dup.NationalIDMatchEmployee + ")")
		}
		var acknowledgedDuplicateOf string
		if dup.MobileMatch {
			if !req.AcknowledgeDuplicateWarning {
				return apierr.Conflict("mobile number matches an existing employee — resubmit with acknowledge_duplicate_warning to proceed")
			}
			acknowledgedDuplicateOf = dup.MobileMatchEmployee
		}

		if err := ValidateWageCeiling(ctx, req.BasicWageMonthly); err != nil {
			return apierr.Validation(err.Error())
		}

		// Generate before the employees INSERT, not after: emp_code/emp_code_seq_no are NOT NULL
		// columns, so the row can't be inserted without them already computed (see
		// RecordInitialCodeHistory's doc comment in empcode.go for why this can't be the other way
		// around either).
		gen, err := Generate(ctx, req.LineID)
		if err != nil {
			return err
		}

		id := uuid.NewString()
		insertData := g.Map{
			"id":                             id,
			"emp_code":                       gen.EmpCode,
			"emp_code_seq_no":                gen.SeqNo,
			"badge_no":                       req.BadgeNo,
			"full_name":                      req.FullName,
			"preferred_name":                 nullableString(req.PreferredName),
			"date_of_birth":                  req.DateOfBirth,
			"gender":                         nullableString(req.Gender),
			"blood_type":                     nullableString(req.BloodType),
			"national_id":                    req.NationalID,
			"national_id_hash":               crypto.HashForLookup(req.NationalID),
			"national_id_expiry":             nullableString(req.NationalIDExpiry),
			"place_of_birth":                 nullableString(req.PlaceOfBirth),
			"nssf_no":                        nullableString(req.NssfNo),
			"labor_book_no":                  nullableString(req.LaborBookNo),
			"marital_status":                 nullableString(req.MaritalStatus),
			"mobile_primary":                 req.MobilePrimary,
			"mobile_primary_hash":            crypto.HashForLookup(req.MobilePrimary),
			"mobile_secondary":               nullableString(req.MobileSecondary),
			"mobile_secondary_hash":          mobileHashOrNil(req.MobileSecondary),
			"emergency_contact_name":         nullableString(req.EmergencyContactName),
			"emergency_contact_mobile":       nullableString(req.EmergencyContactMobile),
			"emergency_contact_relationship": nullableString(req.EmergencyContactRelationship),
			"address_line1":                  nullableString(req.AddressLine1),
			"address_line2":                  nullableString(req.AddressLine2),
			"city":                           nullableString(req.City),
			"state":                          nullableString(req.State),
			"postal_code":                    nullableString(req.PostalCode),
			"nationality_id":                 nullableString(req.NationalityID),
			"employment_contract_id":         req.EmploymentContractID,
			"basic_wage_monthly":             req.BasicWageMonthly,
			"overtime_basic_wage_monthly":    req.OvertimeBasicWageMonthly,
			"join_date":                      req.JoinDate,
			"probation_end_date":             nullableString(req.ProbationEndDate),
			"pay_frequency":                  defaultString(req.PayFrequency, "MONTHLY"),
			"currency":                       defaultString(req.Currency, "USD"),
			"plant_id":                       req.PlantID,
			"department_id":                  req.DepartmentID,
			"line_id":                        nullableString(req.LineID),
			"shift_id":                       nullableString(req.ShiftID),
			"grade_id":                       nullableString(req.GradeID),
			"reports_to_id":                  nullableString(req.ReportsToID),
			"hazardous_duty_flag":            req.HazardousDutyFlag,
			"employee_status":                "ACTIVE",
			"created_by":                     reqctx.UserID(ctx),
			"updated_by":                     reqctx.UserID(ctx),
			"tenant_id":                      reqctx.TenantID(ctx),
		}
		if _, err := dbkit.Model(ctx, "employees").Data(insertData).Insert(); err != nil {
			return fmt.Errorf("create employee: insert: %w", err)
		}

		if err := RecordInitialCodeHistory(ctx, id, gen, req.LineID); err != nil {
			return err
		}

		basicWage, overtimeWage := req.BasicWageMonthly, req.OvertimeBasicWageMonthly
		positionBonus, skillBonus := lookupDefaultBonuses(ctx, req.PositionID, req.SkillID)
		if err := ApplyPositionChange(ctx, PositionChangeInput{
			EmployeeID:               id,
			ValidFrom:                parseDateOrNow(req.JoinDate),
			PlantID:                  req.PlantID,
			DepartmentID:             req.DepartmentID,
			LineID:                   req.LineID,
			ShiftID:                  req.ShiftID,
			GradeID:                  req.GradeID,
			PositionID:               req.PositionID,
			SkillID:                  req.SkillID,
			ReportsToID:              req.ReportsToID,
			BasicWageMonthly:         &basicWage,
			OvertimeBasicWageMonthly: &overtimeWage,
			PositionBonus:            positionBonus,
			SkillBonus:               skillBonus,
			ChangeReason:             "INITIAL_HIRE",
		}); err != nil {
			return err
		}

		durationMonths, err := lookupEmploymentContractDefaultDuration(ctx, req.EmploymentContractID)
		if err != nil {
			return err
		}
		if _, _, err := InsertEmployeeContract(ctx, InsertEmployeeContractInput{
			EmployeeID:           id,
			EmploymentContractID: req.EmploymentContractID,
			ContractFrom:         req.JoinDate,
			DurationMonths:       durationMonths,
			BasicSalary:          req.BasicWageMonthly,
			SupersedePrevious:    false,
			AutoPromoteWage:      false, // wage was just set explicitly at hire — skip auto-promote
		}); err != nil {
			return fmt.Errorf("create employee: initial contract: %w", err)
		}

		if acknowledgedDuplicateOf != "" {
			if _, err := dbkit.Model(ctx, "duplicate_queue").Data(g.Map{
				"tenant_id":           reqctx.TenantID(ctx),
				"new_employee_id":     id,
				"matched_employee_id": acknowledgedDuplicateOf,
				"match_type":          "MOBILE_SOFT_MATCH",
				"acknowledged_by":     reqctx.UserID(ctx),
			}).Insert(); err != nil {
				return fmt.Errorf("create employee: queue duplicate for review: %w", err)
			}
		}

		if err := audit.LogRecordAction(ctx, id, consts.AuditActionCreate, "employee created"); err != nil {
			return err
		}

		contractCode, _ := dbkit.Model(ctx, "tbl_employment_contract").Where("id", req.EmploymentContractID).Value("code")
		if err := outbox.Publish(ctx, consts.EventEmployeeCreated, id, g.Map{
			"employee_id":              id,
			"emp_code":                 gen.EmpCode,
			"badge_no":                 req.BadgeNo,
			"plant_id":                 req.PlantID,
			"department_id":            req.DepartmentID,
			"shift_id":                 req.ShiftID,
			"grade_id":                 req.GradeID,
			"join_date":                req.JoinDate,
			"employment_contract_id":   req.EmploymentContractID,
			"employment_contract_code": contractCode.String(), // replaces stale "employee_type" in §7's documented payload — docs/DECISIONS.md §3
		}); err != nil {
			return err
		}

		if err := notify.Dispatch(ctx, consts.EventEmployeeCreated, "New employee registered", "", id); err != nil {
			return err
		}

		if req.PlantID != "" {
			if err := notify.DispatchPlant(ctx, req.PlantID, consts.PlantNotificationEmployeeCreated,
				"New employee registered", gen.EmpCode+" — "+req.FullName, id); err != nil {
				return err
			}
		}

		result = v1.EmployeeCreateRes{ID: id, EmpCode: gen.EmpCode}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &result, nil
}

func (s *employeeRegistryService) Get(ctx context.Context, req *v1.EmployeeGetReq) (*v1.EmployeeGetRes, error) {
	if _, err := uuid.Parse(req.ID); err != nil {
		return nil, apierr.NotFound("employee not found")
	}
	var detail *v1.EmployeeDetail
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		m := dbkit.ScopeEmployees(ctx, dbkit.Model(ctx, "employees").Where("id", req.ID))
		row, err := m.One()
		if err != nil {
			return fmt.Errorf("get employee: %w", err)
		}
		if row.IsEmpty() {
			return apierr.NotFound("employee not found")
		}
		d, err := mapEmployeeDetail(ctx, row)
		if err != nil {
			return err
		}
		detail = d
		return audit.LogRecordAction(ctx, req.ID, consts.AuditActionPIIAccess, "employee profile viewed")
	})
	if err != nil {
		return nil, err
	}
	return &v1.EmployeeGetRes{EmployeeDetail: detail}, nil
}

func (s *employeeRegistryService) Patch(ctx context.Context, req *v1.EmployeePatchReq) (*v1.EmployeePatchRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureNotTerminated(ctx, req.ID); err != nil {
			return apierr.Conflict(err.Error())
		}

		before, err := dbkit.Model(ctx, "employees").Where("id", req.ID).One()
		if err != nil {
			return fmt.Errorf("patch employee: load current: %w", err)
		}
		if before.IsEmpty() {
			return apierr.NotFound("employee not found")
		}

		// Self-heal missing contract history on edit — same generateContractChain path as the bulk
		// backfill tool, so a zero-history employee gets a plausible chain the moment HR touches them.
		joinDateStr := before["join_date"].String()
		if req.JoinDate != nil {
			joinDateStr = *req.JoinDate
		}
		if joinDate, perr := time.Parse("2006-01-02", joinDateStr); perr == nil {
			if _, err := ensureEmployeeContractHistoryIfMissing(
				ctx,
				reqctx.TenantID(ctx),
				req.ID,
				reqctx.UserID(ctx),
				joinDate,
				before["basic_wage_monthly"].Float64(),
			); err != nil {
				return fmt.Errorf("patch employee: backfill contract history: %w", err)
			}
		}

		patch := g.Map{}
		newValues := map[string]any{}
		setIfPresent(patch, newValues, "full_name", req.FullName)
		setIfPresent(patch, newValues, "preferred_name", req.PreferredName)
		setIfPresent(patch, newValues, "gender", req.Gender)
		setIfPresent(patch, newValues, "blood_type", req.BloodType)
		setIfPresent(patch, newValues, "nationality_id", req.NationalityID)
		setIfPresent(patch, newValues, "mobile_primary", req.MobilePrimary)
		setIfPresent(patch, newValues, "mobile_secondary", req.MobileSecondary)
		// Keep the *_hash siblings in lockstep with the plaintext-bound values above whenever they
		// change, same as Create — otherwise a patched phone number would never surface in exact-match
		// search (dbkit.ListOptions.ExactMatchColumns) despite the visible field having changed.
		if req.MobilePrimary != nil {
			patch["mobile_primary_hash"] = mobileHashOrNil(*req.MobilePrimary)
		}
		if req.MobileSecondary != nil {
			patch["mobile_secondary_hash"] = mobileHashOrNil(*req.MobileSecondary)
		}
		setIfPresent(patch, newValues, "emergency_contact_name", req.EmergencyContactName)
		setIfPresent(patch, newValues, "emergency_contact_mobile", req.EmergencyContactMobile)
		setIfPresent(patch, newValues, "address_line1", req.AddressLine1)
		setIfPresent(patch, newValues, "address_line2", req.AddressLine2)
		setIfPresent(patch, newValues, "city", req.City)
		setIfPresent(patch, newValues, "state", req.State)
		setIfPresent(patch, newValues, "postal_code", req.PostalCode)
		setIfPresent(patch, newValues, "labor_book_no", req.LaborBookNo)
		setIfPresent(patch, newValues, "pay_frequency", req.PayFrequency)
		setIfPresent(patch, newValues, "currency", req.Currency)
		setIfPresent(patch, newValues, "reports_to_id", req.ReportsToID)
		setBoolIfPresent(patch, newValues, "hazardous_duty_flag", req.HazardousDutyFlag)
		setIfPresent(patch, newValues, "nssf_no", req.NssfNo)
		setIfPresent(patch, newValues, "marital_status", req.MaritalStatus)
		setIfPresent(patch, newValues, "national_id_expiry", req.NationalIDExpiry)
		setIfPresent(patch, newValues, "place_of_birth", req.PlaceOfBirth)
		setIfPresent(patch, newValues, "emergency_contact_relationship", req.EmergencyContactRelationship)
		setIfPresent(patch, newValues, "education_school_name", req.EducationSchoolName)
		setIfPresent(patch, newValues, "education_degree", req.EducationDegree)
		setIfPresent(patch, newValues, "education_field_of_study", req.EducationFieldOfStudy)
		setIfPresent(patch, newValues, "education_graduation_date", req.EducationGraduationDate)
		setIfPresent(patch, newValues, "join_date", req.JoinDate)
		if req.IsNonExpat != nil {
			patch["is_non_expat"] = *req.IsNonExpat
			newValues["is_non_expat"] = *req.IsNonExpat
		}
		if len(patch) == 0 {
			return apierr.Validation("no fields to update")
		}
		patch["updated_by"] = reqctx.UserID(ctx)

		if _, err := dbkit.Model(ctx, "employees").Where("id", req.ID).Data(patch).Update(); err != nil {
			return fmt.Errorf("patch employee: %w", err)
		}

		oldValues := map[string]any{}
		for field := range newValues {
			oldValues[field] = before[field].String()
		}
		if err := audit.DiffAndLog(ctx, req.ID, oldValues, newValues, req.ChangeReason); err != nil {
			return err
		}

		type fieldChange struct {
			Field    string `json:"field"`
			OldValue string `json:"old_value"`
			NewValue string `json:"new_value"`
		}
		changedFields := make([]fieldChange, 0, len(newValues))
		for field, newVal := range newValues {
			changedFields = append(changedFields, fieldChange{
				Field: field, OldValue: fmt.Sprint(oldValues[field]), NewValue: fmt.Sprint(newVal),
			})
		}

		if err := outbox.Publish(ctx, consts.EventEmployeeUpdated, req.ID, g.Map{
			"employee_id":    req.ID,
			"changed_fields": changedFields,
			"effective_date": time.Now().Format("2006-01-02"),
		}); err != nil {
			return err
		}

		if err := notify.Dispatch(ctx, consts.EventEmployeeUpdated, "Employee profile updated",
			fmt.Sprintf("%d field(s) changed", len(changedFields)), req.ID); err != nil {
			return err
		}

		if req.JoinDate != nil {
			oldJoin := before["join_date"].String()
			newJoin := *req.JoinDate
			if oldJoin != newJoin {
				plantID := before["plant_id"].String()
				if plantID != "" {
					if err := notify.DispatchPlant(ctx, plantID, consts.PlantNotificationEmployeeJoinDateChanged,
						"Join date changed", oldJoin+" → "+newJoin, req.ID); err != nil {
						return err
					}
				}
			}
		}

		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.EmployeePatchRes{ID: req.ID}, nil
}

// PatchNationalID backfills an employee's national_id from a confirmed document upload (the
// NATIONAL_ID doc number the uploader confirmed in the Document Vault). It is the only post-creation
// writer for national_id — the field is deliberately excluded from EmployeePatchReq (create-once-
// then-immutable PII). Backfill-only: if national_id is already set the call is refused, so a
// re-upload can never silently clobber a value set at onboarding. Mirrors Create's hard-duplicate
// guard (national_id_hash), Patch's audit + outbox event, and writes through dbkit.Model so the
// crypto hook encrypts national_id at rest (same as Create).
func (s *employeeRegistryService) PatchNationalID(ctx context.Context, req *v1.EmployeeNationalIDPatchReq) (*v1.EmployeeNationalIDPatchRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureNotTerminated(ctx, req.ID); err != nil {
			return apierr.Conflict(err.Error())
		}

		before, err := dbkit.Model(ctx, "employees").Where("id", req.ID).One()
		if err != nil {
			return fmt.Errorf("patch national_id: load current: %w", err)
		}
		if before.IsEmpty() {
			return apierr.NotFound("employee not found")
		}
		// Backfill-only: refuse to overwrite an existing national_id. Keeps the create-once-then-
		// immutable guarantee intact even through this dedicated path.
		if before["national_id"].String() != "" {
			return apierr.Conflict("national ID is already set for this employee and can only be set once")
		}
		// Same hard-duplicate guard as Create: a national_id matching another employee is a real
		// duplicate, not a backfill to allow. Empty mobile skips the mobile scan in CheckDuplicate.
		dup, err := CheckDuplicate(ctx, req.NationalID, "")
		if err != nil {
			return err
		}
		if dup.NationalIDMatch {
			return apierr.Conflict("national ID matches an existing employee record (" + dup.NationalIDMatchEmployee + ")")
		}

		if _, err := dbkit.Model(ctx, "employees").Where("id", req.ID).Data(g.Map{
			"national_id":      req.NationalID,
			"national_id_hash": crypto.HashForLookup(req.NationalID),
			"updated_by":       reqctx.UserID(ctx),
		}).Update(); err != nil {
			return fmt.Errorf("patch national_id: %w", err)
		}

		if err := audit.DiffAndLog(ctx, req.ID,
			map[string]any{"national_id": ""},
			map[string]any{"national_id": req.NationalID},
			defaultString(req.ChangeReason, "Backfilled from NATIONAL_ID document upload"),
		); err != nil {
			return err
		}

		if err := outbox.Publish(ctx, consts.EventEmployeeUpdated, req.ID, g.Map{
			"employee_id": req.ID,
			"changed_fields": []map[string]string{
				{"field": "national_id", "old_value": "", "new_value": req.NationalID},
			},
			"effective_date": time.Now().Format("2006-01-02"),
		}); err != nil {
			return err
		}
		return notify.Dispatch(ctx, consts.EventEmployeeUpdated, "National ID backfilled",
			"national_id set from document upload", req.ID)
	})
	if err != nil {
		return nil, err
	}
	return &v1.EmployeeNationalIDPatchRes{ID: req.ID}, nil
}

func setIfPresent(patch g.Map, newValues map[string]any, field string, v *string) {
	if v == nil {
		return
	}
	patch[field] = *v
	newValues[field] = *v
}

func setBoolIfPresent(patch g.Map, newValues map[string]any, field string, v *bool) {
	if v == nil {
		return
	}
	patch[field] = *v
	newValues[field] = *v
}

func (s *employeeRegistryService) Terminate(ctx context.Context, req *v1.EmployeeTerminateReq) (*v1.EmployeeTerminateRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		in := TerminationInput{
			EmployeeID:        req.ID,
			TerminationDate:   parseDateOrNow(req.TerminationDate),
			TerminationType:   req.TerminationType,
			TerminationReason: req.TerminationReason,
		}
		if req.NoticeDate != "" {
			nd := parseDateOrNow(req.NoticeDate)
			in.NoticeDate = &nd
		}
		if err := Terminate(ctx, in); err != nil {
			return apierr.Validation(err.Error())
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.EmployeeTerminateRes{ID: req.ID, EmployeeStatus: "TERMINATED"}, nil
}

func (s *employeeRegistryService) Reinstate(ctx context.Context, req *v1.EmployeeReinstateReq) (*v1.EmployeeReinstateRes, error) {
	var restoredStatus string
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		status, err := Reinstate(ctx, req.ID, req.Reason)
		if err != nil {
			return apierr.Forbidden(err.Error())
		}
		restoredStatus = status
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.EmployeeReinstateRes{ID: req.ID, EmployeeStatus: restoredStatus}, nil
}

func (s *employeeRegistryService) NationalityList(ctx context.Context, req *v1.NationalityListReq) (*v1.NationalityListRes, error) {
	out := []v1.NationalityItem{}
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		rows, err := dbkit.Model(ctx, "tbl_nationality").
			Fields("id", "name", "iso_code", "is_non_expat").
			OrderAsc("name").All()
		if err != nil {
			return fmt.Errorf("tbl_nationality list: %w", err)
		}
		for _, row := range rows {
			out = append(out, v1.NationalityItem{
				ID:         row["id"].String(),
				Name:       row["name"].String(),
				ISOCode:    row["iso_code"].String(),
				IsNonExpat: row["is_non_expat"].Bool(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.NationalityListRes{Data: out}, nil
}

// lookupDefaultBonuses resolves position/skill master default bonus values for initial hire.
func lookupDefaultBonuses(ctx context.Context, positionID, skillID string) (positionBonus, skillBonus *float64) {
	if positionID != "" {
		row, err := dbkit.Model(ctx, "tbl_position").Where("id", positionID).One()
		if err == nil && !row.IsEmpty() {
			v := row["default_position_bonus"].Float64()
			positionBonus = &v
		}
	}
	if skillID != "" {
		row, err := dbkit.Model(ctx, "tbl_skill").Where("id", skillID).One()
		if err == nil && !row.IsEmpty() {
			v := row["default_skill_bonus"].Float64()
			skillBonus = &v
		}
	}
	return positionBonus, skillBonus
}
