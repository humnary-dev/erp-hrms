package workforce

import (
	"context"
	"encoding/csv"
	"encoding/json"
	"fmt"
	"io"
	"strconv"
	"strings"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/ratelimit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

// bulkImportColumns is the CSV header the downloadable template uses, in order — aligned with
// AddEmployeeWizard's two-step field set (personal info, then assignment & wage). Lookup columns
// use human-readable *_name headers; employee_registry_bulk_resolve.go resolves them to IDs
// (auto-creating Tier-1/2 master data when missing, hard-failing on unknown contract types).
var bulkImportColumns = []string{
	// Step 1 — Personal
	"full_name", "preferred_name", "gender", "date_of_birth", "marital_status",
	"national_id", "national_id_expiry", "nssf_no", "labor_book_no", "mobile_primary",
	"nationality_name", "place_of_birth", "address_line1", "city", "state", "postal_code",
	// Step 2 — Assignment & Wage
	"badge_no", "join_date", "plant_name", "department_name", "production_line_name", "position_name",
	"grade_name", "skill_name", "shift_name", "employment_contract_name",
	"basic_wage_monthly", "overtime_basic_wage_monthly",
}

type bulkImportRowError struct {
	Row     int    `json:"row"`
	Field   string `json:"field,omitempty"`
	Message string `json:"message"`
}

// BulkImportCreate implements §8's rate limit (1 job per tenant per 5 minutes) and processes the
// upload synchronously within the request — each row goes through the exact same Create path a
// single-employee POST does, so bulk-imported employees get identical duplicate detection, wage
// ceiling, and code generation as any other create. A true background worker (polling
// bulk_import_jobs the way internal/outboxrelay polls outbox_events) is the natural next step once
// import volumes justify not blocking the request; left as a follow-up, noted here rather than
// silently built as if it were already async.
func (s *employeeRegistryService) BulkImportCreate(ctx context.Context, req *v1.BulkImportCreateReq) (*v1.BulkImportCreateRes, error) {
	tenantID := reqctx.TenantID(ctx)
	allowed, err := ratelimit.AllowBulkImport(ctx, tenantID)
	if err != nil {
		return nil, apierr.Internal("rate limit check failed: " + err.Error())
	}
	if !allowed {
		return nil, apierr.RateLimited("bulk import is limited to 1 job per tenant per " + ratelimit.BulkImportInterval.String())
	}

	file, err := req.File.Open()
	if err != nil {
		return nil, apierr.Validation("could not open uploaded file: " + err.Error())
	}
	defer file.Close()

	rows, err := parseBulkImportCSV(file)
	if err != nil {
		return nil, apierr.Validation("could not parse CSV: " + err.Error())
	}

	jobID := uuid.NewString()
	if err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "bulk_import_jobs").Data(g.Map{
			"id":         jobID,
			"tenant_id":  tenantID,
			"status":     "PROCESSING",
			"file_name":  req.File.Filename,
			"total_rows": len(rows),
			"created_by": reqctx.UserID(ctx),
		}).Insert()
		return err
	}); err != nil {
		return nil, apierr.Internal("create import job: " + err.Error())
	}

	successCount, errorReport, createdRefs := processBulkImportRows(ctx, rows)

	// json.Marshal on a nil slice (the zero-error/zero-created-ref case) produces the JSON literal
	// `null`, not `[]` — the frontend does `JSON.parse(status.error_report).length` unconditionally,
	// which throws on `null` ("null is not an object"). Normalize to an empty slice first so the
	// stored JSON is always a real array.
	if errorReport == nil {
		errorReport = []bulkImportRowError{}
	}
	if createdRefs == nil {
		createdRefs = []bulkImportCreatedRef{}
	}
	errorJSON, _ := json.Marshal(errorReport)
	createdRefsJSON, _ := json.Marshal(createdRefs)
	if err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "bulk_import_jobs").Where("id", jobID).Data(g.Map{
			"status":         "COMPLETED",
			"processed_rows": len(rows),
			"success_count":  successCount,
			"error_count":    len(errorReport),
			"error_report":   string(errorJSON),
			"created_refs":   string(createdRefsJSON),
			"completed_at":   nowSQL(),
		}).Update()
		return err
	}); err != nil {
		return nil, apierr.Internal("finalize import job: " + err.Error())
	}

	return &v1.BulkImportCreateRes{JobID: jobID}, nil
}

func parseBulkImportCSV(r io.Reader) ([]map[string]string, error) {
	reader := csv.NewReader(r)
	header, err := reader.Read()
	if err != nil {
		return nil, fmt.Errorf("read header: %w", err)
	}
	var rows []map[string]string
	for {
		record, err := reader.Read()
		if err == io.EOF {
			break
		}
		if err != nil {
			return nil, fmt.Errorf("read row: %w", err)
		}
		row := make(map[string]string, len(header))
		for i, col := range header {
			if i < len(record) {
				row[col] = record[i]
			}
		}
		rows = append(rows, row)
	}
	return rows, nil
}

var bulkImportGenderSynonyms = map[string]string{
	"M": "MALE", "MALE": "MALE",
	"F": "FEMALE", "FEMALE": "FEMALE",
	"O": "OTHER", "OTHER": "OTHER",
}

var bulkImportMaritalStatusSynonyms = map[string]string{
	"S": "SINGLE", "SINGLE": "SINGLE",
	"M": "MARRIED", "MARRIED": "MARRIED",
	"D": "DIVORCED", "DIVORCED": "DIVORCED",
	"W": "WIDOWED", "WIDOWED": "WIDOWED",
}

// normalizeBulkImportGender maps common spreadsheet spellings (M/Male/male, etc.) to the canonical
// enum before gvalid's case-sensitive in: rule runs. Unrecognized values are returned trimmed and
// uppercased so the existing validator still rejects typos.
func normalizeBulkImportGender(s string) string {
	return normalizeBulkImportEnum(s, bulkImportGenderSynonyms)
}

// normalizeBulkImportMaritalStatus is the marital_status column counterpart — note M means Married
// here, not Male; each column has its own synonym table.
func normalizeBulkImportMaritalStatus(s string) string {
	return normalizeBulkImportEnum(s, bulkImportMaritalStatusSynonyms)
}

func normalizeBulkImportEnum(s string, synonyms map[string]string) string {
	trimmed := strings.TrimSpace(s)
	if trimmed == "" {
		return ""
	}
	key := strings.ToUpper(trimmed)
	if canonical, ok := synonyms[key]; ok {
		return canonical
	}
	return key
}

// processBulkImportRows drives Create per row, inside its own transaction (a bad row must not roll
// back rows that already succeeded) and accumulates failures instead of aborting the whole batch.
func bulkImportRowToCreateReq(row map[string]string, refs *bulkImportResolvedIDs) *v1.EmployeeCreateReq {
	basicWage, _ := strconv.ParseFloat(row["basic_wage_monthly"], 64)
	overtimeWage, _ := strconv.ParseFloat(row["overtime_basic_wage_monthly"], 64)
	return &v1.EmployeeCreateReq{
		BadgeNo:                  row["badge_no"],
		FullName:                 row["full_name"],
		PreferredName:            row["preferred_name"],
		DateOfBirth:              row["date_of_birth"],
		Gender:                   normalizeBulkImportGender(row["gender"]),
		MaritalStatus:            normalizeBulkImportMaritalStatus(row["marital_status"]),
		NationalID:               row["national_id"],
		NationalIDExpiry:         row["national_id_expiry"],
		PlaceOfBirth:             row["place_of_birth"],
		NssfNo:                   row["nssf_no"],
		LaborBookNo:              row["labor_book_no"],
		MobilePrimary:            row["mobile_primary"],
		AddressLine1:             row["address_line1"],
		City:                     row["city"],
		State:                    row["state"],
		PostalCode:               row["postal_code"],
		NationalityID:            refs.NationalityID,
		EmploymentContractID:     refs.EmploymentContractID,
		BasicWageMonthly:         basicWage,
		OvertimeBasicWageMonthly: overtimeWage,
		JoinDate:                 row["join_date"],
		PlantID:                  refs.PlantID,
		DepartmentID:             refs.DepartmentID,
		LineID:                   refs.LineID,
		ShiftID:                  refs.ShiftID,
		GradeID:                  refs.GradeID,
		PositionID:               refs.PositionID,
		SkillID:                  refs.SkillID,
	}
}

func processBulkImportRows(ctx context.Context, rows []map[string]string) (successCount int, errors []bulkImportRowError, createdRefs []bulkImportCreatedRef) {
	tenantID := reqctx.TenantID(ctx)
	cache := newBulkImportRefCache(tenantID)
	svc := &employeeRegistryService{}
	for i, row := range rows {
		rowNum := i + 2 // 1-indexed data row, plus header row
		var resolved *bulkImportResolvedIDs
		err := dbkit.Transaction(ctx, func(ctx context.Context) error {
			var resolveErr error
			resolved, resolveErr = cache.resolveRow(ctx, row, rowNum)
			return resolveErr
		})
		if err != nil {
			errors = append(errors, bulkImportRowError{Row: rowNum, Message: err.Error()})
			continue
		}
		createReq := bulkImportRowToCreateReq(row, resolved)
		if _, err := svc.Create(ctx, createReq); err != nil {
			errors = append(errors, bulkImportRowError{Row: rowNum, Message: err.Error()})
			continue
		}
		successCount++
	}
	return successCount, errors, cache.created
}

func (s *employeeRegistryService) BulkImportStatus(ctx context.Context, req *v1.BulkImportStatusReq) (*v1.BulkImportStatusRes, error) {
	var res v1.BulkImportStatusRes
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		row, err := dbkit.Model(ctx, "bulk_import_jobs").Where("id", req.JobID).One()
		if err != nil {
			return fmt.Errorf("load import job: %w", err)
		}
		if row.IsEmpty() {
			return apierr.NotFound("import job not found")
		}
		res = v1.BulkImportStatusRes{
			JobID:         row["id"].String(),
			Status:        row["status"].String(),
			TotalRows:     row["total_rows"].Int(),
			ProcessedRows: row["processed_rows"].Int(),
			SuccessCount:  row["success_count"].Int(),
			ErrorCount:    row["error_count"].Int(),
			ErrorReport:   row["error_report"].String(),
			CreatedRefs:   row["created_refs"].String(),
			CreatedAt:     row["created_at"].String(),
			CompletedAt:   row["completed_at"].String(),
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &res, nil
}

func (s *employeeRegistryService) DuplicateList(ctx context.Context, req *v1.DuplicateListReq) (*v1.DuplicateListRes, error) {
	lister := dbkit.NewLister(dbkit.ListParams{Page: req.Page, PageSize: req.PageSize}, dbkit.ListOptions{
		DefaultSort: "created_at desc",
		MaxPageSize: 200,
	})

	var (
		total int
		rows  []map[string]any
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := dbkit.Model(ctx, "duplicate_queue").Where("status", "PENDING")
		cnt, err := lister.Count(base).Count()
		if err != nil {
			return err
		}
		total = cnt

		result, err := lister.List(base).All()
		if err != nil {
			return err
		}
		for _, r := range result {
			rows = append(rows, r.Map())
		}
		return nil
	})
	if err != nil {
		return nil, err
	}

	items := make([]v1.DuplicateListItem, 0, len(rows))
	for _, row := range rows {
		newID := g.NewVar(row["new_employee_id"]).String()
		matchedID := g.NewVar(row["matched_employee_id"]).String()
		refs, err := LookupRefs(ctx, "employees", "full_name", "emp_code", []string{newID, matchedID})
		if err != nil {
			return nil, err
		}
		items = append(items, v1.DuplicateListItem{
			ID:              g.NewVar(row["id"]).String(),
			NewEmployee:     v1.RefBrief(refs[newID]),
			MatchedEmployee: v1.RefBrief(refs[matchedID]),
			MatchType:       g.NewVar(row["match_type"]).String(),
			Status:          g.NewVar(row["status"]).String(),
			CreatedAt:       g.NewVar(row["created_at"]).String(),
		})
	}

	return &v1.DuplicateListRes{
		Data: items,
		Page: v1.NewPageMeta(req.Page, orDefault(req.PageSize, 50), total),
	}, nil
}

func (s *employeeRegistryService) DuplicateResolve(ctx context.Context, req *v1.DuplicateResolveReq) (*v1.DuplicateResolveRes, error) {
	status := "DISMISSED"
	if req.Resolution == "MERGED" {
		status = "MERGED"
	}
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		row, err := dbkit.Model(ctx, "duplicate_queue").Where("id", req.ID).One()
		if err != nil {
			return err
		}
		if row.IsEmpty() {
			return apierr.NotFound("duplicate queue entry not found")
		}
		_, err = dbkit.Model(ctx, "duplicate_queue").Where("id", req.ID).Data(g.Map{
			"status":           status,
			"resolved_by":      reqctx.UserID(ctx),
			"resolved_at":      nowSQL(),
			"resolution_notes": req.ResolutionNotes,
		}).Update()
		return err
	})
	if err != nil {
		return nil, err
	}
	return &v1.DuplicateResolveRes{ID: req.ID, Status: status}, nil
}
