package workforce

import (
	"context"
	"fmt"
	"strings"
	"unicode"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	"github.com/factoryhrms/hrms-backend/internal/dbkit"
)

type bulkImportCreatedRef struct {
	EntityType string `json:"entity_type"`
	Name       string `json:"name"`
	Row        int    `json:"row"`
	ID         string `json:"id,omitempty"`
}

type bulkImportResolvedIDs struct {
	NationalityID        string
	PlantID              string
	DepartmentID         string
	LineID               string
	ShiftID              string
	GradeID              string
	PositionID           string
	SkillID              string
	EmploymentContractID string
}

type bulkImportRefCache struct {
	tenantID string
	created  []bulkImportCreatedRef

	nationality        map[string]string
	plant              map[string]string
	department         map[string]string
	productionLine     map[string]string
	shift              map[string]string
	grade              map[string]string
	position           map[string]string
	skill              map[string]string
	employmentContract map[string]string
}

func newBulkImportRefCache(tenantID string) *bulkImportRefCache {
	return &bulkImportRefCache{
		tenantID:           tenantID,
		nationality:        make(map[string]string),
		plant:              make(map[string]string),
		department:         make(map[string]string),
		productionLine:     make(map[string]string),
		shift:              make(map[string]string),
		grade:              make(map[string]string),
		position:           make(map[string]string),
		skill:              make(map[string]string),
		employmentContract: make(map[string]string),
	}
}

func bulkImportNormName(s string) string {
	return strings.ToLower(strings.TrimSpace(s))
}

func bulkImportDeriveCode(name string, maxLen int) string {
	var b strings.Builder
	lastDash := false
	for _, r := range name {
		switch {
		case unicode.IsLetter(r) || unicode.IsDigit(r):
			b.WriteRune(unicode.ToUpper(r))
			lastDash = false
		case r == ' ' || r == '-' || r == '_':
			if b.Len() > 0 && !lastDash {
				b.WriteRune('-')
				lastDash = true
			}
		}
	}
	code := strings.Trim(b.String(), "-")
	if code == "" {
		code = "AUTO"
	}
	if len(code) > maxLen {
		code = code[:maxLen]
	}
	return code
}

func bulkImportUniqueCode(ctx context.Context, table, tenantID, baseCode string) (string, error) {
	code := baseCode
	for i := 0; i < 20; i++ {
		m := dbkit.Model(ctx, table).Where("code", code)
		if tenantID != "" {
			m = m.Where("tenant_id", tenantID)
		}
		row, err := m.One()
		if err != nil {
			return "", err
		}
		if row.IsEmpty() {
			return code, nil
		}
		suffix := fmt.Sprintf("-%d", i+2)
		maxBase := 50 - len(suffix)
		if maxBase < 1 {
			maxBase = 1
		}
		if len(baseCode) > maxBase {
			code = baseCode[:maxBase] + suffix
		} else {
			code = baseCode + suffix
		}
	}
	return "", fmt.Errorf("could not derive a unique code for %q", baseCode)
}

func bulkImportLookupIDsByName(ctx context.Context, table, name string, scope func(m *gdb.Model) *gdb.Model) ([]string, error) {
	m := dbkit.Model(ctx, table).Where("LOWER(name) = ?", bulkImportNormName(name))
	if scope != nil {
		m = scope(m)
	}
	rows, err := m.Fields("id").All()
	if err != nil {
		return nil, fmt.Errorf("lookup %s by name: %w", table, err)
	}
	ids := make([]string, 0, len(rows))
	for _, row := range rows {
		ids = append(ids, row["id"].String())
	}
	return ids, nil
}

func bulkImportRequireSingleID(table, name string, ids []string) (string, error) {
	switch len(ids) {
	case 0:
		return "", nil
	case 1:
		return ids[0], nil
	default:
		return "", fmt.Errorf("%q matches %d %s records — ambiguous, fix the source data or use a more specific name", name, len(ids), table)
	}
}

func (c *bulkImportRefCache) recordCreated(entityType, name string, rowNum int, id string) {
	c.created = append(c.created, bulkImportCreatedRef{
		EntityType: entityType,
		Name:       name,
		Row:        rowNum,
		ID:         id,
	})
}

func bulkImportNextDisplayOrder(ctx context.Context, table, tenantID string) (int, error) {
	val, err := dbkit.Model(ctx, table).Where("tenant_id", tenantID).Max("display_order_no")
	if err != nil {
		return 0, err
	}
	return int(val) + 1, nil
}

func (c *bulkImportRefCache) resolveNationality(ctx context.Context, name string, rowNum int) (string, error) {
	name = strings.TrimSpace(name)
	if name == "" {
		return "", nil
	}
	key := bulkImportNormName(name)
	if id, ok := c.nationality[key]; ok {
		return id, nil
	}
	ids, err := bulkImportLookupIDsByName(ctx, "tbl_nationality", name, nil)
	if err != nil {
		return "", err
	}
	id, err := bulkImportRequireSingleID("nationality", name, ids)
	if err != nil {
		return "", err
	}
	if id == "" {
		id = uuid.NewString()
		if _, err := dbkit.Model(ctx, "tbl_nationality").Data(g.Map{
			"id":   id,
			"name": name,
		}).Insert(); err != nil {
			return "", fmt.Errorf("auto-create nationality %q: %w", name, err)
		}
		c.recordCreated("nationality", name, rowNum, id)
	}
	c.nationality[key] = id
	return id, nil
}

func (c *bulkImportRefCache) resolvePlant(ctx context.Context, name string, rowNum int) (string, error) {
	name = strings.TrimSpace(name)
	if name == "" {
		return "", fmt.Errorf("plant_name is required")
	}
	key := bulkImportNormName(name)
	if id, ok := c.plant[key]; ok {
		return id, nil
	}
	ids, err := bulkImportLookupIDsByName(ctx, "plants", name, func(m *gdb.Model) *gdb.Model {
		return m.Where("tenant_id", c.tenantID)
	})
	if err != nil {
		return "", err
	}
	id, err := bulkImportRequireSingleID("plant", name, ids)
	if err != nil {
		return "", err
	}
	if id == "" {
		baseCode := bulkImportDeriveCode(name, 10)
		code, err := bulkImportUniqueCode(ctx, "plants", c.tenantID, baseCode)
		if err != nil {
			return "", err
		}
		id = uuid.NewString()
		if _, err := dbkit.Model(ctx, "plants").Data(g.Map{
			"id":                   id,
			"tenant_id":            c.tenantID,
			"code":                 code,
			"name":                 name,
			"timezone":             "Asia/Phnom_Penh",
			"is_active":            true,
			"authorized_headcount": 0,
		}).Insert(); err != nil {
			return "", fmt.Errorf("auto-create plant %q: %w", name, err)
		}
		c.recordCreated("plant", name, rowNum, id)
	}
	c.plant[key] = id
	return id, nil
}

func (c *bulkImportRefCache) resolveDepartment(ctx context.Context, plantID, name string, rowNum int) (string, error) {
	name = strings.TrimSpace(name)
	if name == "" {
		return "", fmt.Errorf("department_name is required")
	}
	if plantID == "" {
		return "", fmt.Errorf("department_name requires a resolved plant")
	}
	key := plantID + "|" + bulkImportNormName(name)
	if id, ok := c.department[key]; ok {
		return id, nil
	}
	ids, err := bulkImportLookupIDsByName(ctx, "departments", name, func(m *gdb.Model) *gdb.Model {
		return m.Where("tenant_id", c.tenantID).Where("plant_id", plantID)
	})
	if err != nil {
		return "", err
	}
	id, err := bulkImportRequireSingleID("department", name, ids)
	if err != nil {
		return "", err
	}
	if id == "" {
		baseCode := bulkImportDeriveCode(name, 50)
		code, err := bulkImportUniqueCode(ctx, "departments", c.tenantID, baseCode)
		if err != nil {
			return "", err
		}
		displayOrder, err := bulkImportNextDisplayOrder(ctx, "departments", c.tenantID)
		if err != nil {
			return "", err
		}
		id = uuid.NewString()
		if _, err := dbkit.Model(ctx, "departments").Data(g.Map{
			"id":               id,
			"tenant_id":        c.tenantID,
			"plant_id":         plantID,
			"code":             code,
			"name":             name,
			"display_order_no": displayOrder,
			"is_active":        true,
		}).Insert(); err != nil {
			return "", fmt.Errorf("auto-create department %q: %w", name, err)
		}
		c.recordCreated("department", name, rowNum, id)
	}
	c.department[key] = id
	return id, nil
}

func (c *bulkImportRefCache) resolveProductionLine(ctx context.Context, plantID, departmentID, name string, rowNum int) (string, error) {
	name = strings.TrimSpace(name)
	if name == "" {
		return "", nil
	}
	if plantID == "" || departmentID == "" {
		return "", fmt.Errorf("production_line_name requires resolved plant and department")
	}
	key := plantID + "|" + departmentID + "|" + bulkImportNormName(name)
	if id, ok := c.productionLine[key]; ok {
		return id, nil
	}
	ids, err := bulkImportLookupIDsByName(ctx, "production_lines", name, func(m *gdb.Model) *gdb.Model {
		return m.Where("tenant_id", c.tenantID).Where("plant_id", plantID).Where("department_id", departmentID)
	})
	if err != nil {
		return "", err
	}
	id, err := bulkImportRequireSingleID("production line", name, ids)
	if err != nil {
		return "", err
	}
	if id == "" {
		baseCode := bulkImportDeriveCode(name, 50)
		code, err := bulkImportUniqueCode(ctx, "production_lines", c.tenantID, baseCode)
		if err != nil {
			return "", err
		}
		displayOrder, err := bulkImportNextDisplayOrder(ctx, "production_lines", c.tenantID)
		if err != nil {
			return "", err
		}
		id = uuid.NewString()
		if _, err := dbkit.Model(ctx, "production_lines").Data(g.Map{
			"id":               id,
			"tenant_id":        c.tenantID,
			"plant_id":         plantID,
			"department_id":    departmentID,
			"code":             code,
			"name":             name,
			"display_order_no": displayOrder,
			"is_active":        true,
		}).Insert(); err != nil {
			return "", fmt.Errorf("auto-create production line %q: %w", name, err)
		}
		c.recordCreated("production_line", name, rowNum, id)
	}
	c.productionLine[key] = id
	return id, nil
}

func (c *bulkImportRefCache) resolveShift(ctx context.Context, name string, rowNum int) (string, error) {
	name = strings.TrimSpace(name)
	if name == "" {
		return "", nil
	}
	key := bulkImportNormName(name)
	if id, ok := c.shift[key]; ok {
		return id, nil
	}
	ids, err := bulkImportLookupIDsByName(ctx, "tbl_shift", name, func(m *gdb.Model) *gdb.Model {
		return m.Where("tenant_id", c.tenantID)
	})
	if err != nil {
		return "", err
	}
	id, err := bulkImportRequireSingleID("shift", name, ids)
	if err != nil {
		return "", err
	}
	if id == "" {
		baseCode := bulkImportDeriveCode(name, 30)
		code, err := bulkImportUniqueCode(ctx, "tbl_shift", c.tenantID, baseCode)
		if err != nil {
			return "", err
		}
		id = uuid.NewString()
		if _, err := dbkit.Model(ctx, "tbl_shift").Data(g.Map{
			"id":                                              id,
			"tenant_id":                                       c.tenantID,
			"code":                                            code,
			"name":                                            name,
			"working_day_per_month":                           26,
			"working_hour_per_day":                            8.00,
			"total_limited_come_late_and_leave_early_per_month": 3,
			"off_day":                                         0,
			"is_active":                                       true,
		}).Insert(); err != nil {
			return "", fmt.Errorf("auto-create shift %q: %w", name, err)
		}
		c.recordCreated("shift", name, rowNum, id)
	}
	c.shift[key] = id
	return id, nil
}

func (c *bulkImportRefCache) resolveGrade(ctx context.Context, name string, rowNum int) (string, error) {
	return c.resolveTier1Master(ctx, "tbl_grade", "grade", name, rowNum, c.grade, func(id, name string) (g.Map, error) {
		displayOrder, err := bulkImportNextDisplayOrder(ctx, "tbl_grade", c.tenantID)
		if err != nil {
			return nil, err
		}
		return g.Map{
			"id":               id,
			"tenant_id":        c.tenantID,
			"name":             name,
			"display_order_no": displayOrder,
		}, nil
	})
}

func (c *bulkImportRefCache) resolvePosition(ctx context.Context, name string, rowNum int) (string, error) {
	return c.resolveTier1Master(ctx, "tbl_position", "position", name, rowNum, c.position, func(id, name string) (g.Map, error) {
		displayOrder, err := bulkImportNextDisplayOrder(ctx, "tbl_position", c.tenantID)
		if err != nil {
			return nil, err
		}
		return g.Map{
			"id":               id,
			"tenant_id":        c.tenantID,
			"name":             name,
			"display_order_no": displayOrder,
		}, nil
	})
}

func (c *bulkImportRefCache) resolveSkill(ctx context.Context, name string, rowNum int) (string, error) {
	return c.resolveTier1Master(ctx, "tbl_skill", "skill", name, rowNum, c.skill, func(id, name string) (g.Map, error) {
		displayOrder, err := bulkImportNextDisplayOrder(ctx, "tbl_skill", c.tenantID)
		if err != nil {
			return nil, err
		}
		return g.Map{
			"id":               id,
			"tenant_id":        c.tenantID,
			"name":             name,
			"display_order_no": displayOrder,
		}, nil
	})
}

func (c *bulkImportRefCache) resolveTier1Master(
	ctx context.Context,
	table, entityType, name string,
	rowNum int,
	cache map[string]string,
	buildInsert func(id, name string) (g.Map, error),
) (string, error) {
	name = strings.TrimSpace(name)
	if name == "" {
		return "", nil
	}
	key := bulkImportNormName(name)
	if id, ok := cache[key]; ok {
		return id, nil
	}
	ids, err := bulkImportLookupIDsByName(ctx, table, name, func(m *gdb.Model) *gdb.Model {
		return m.Where("tenant_id", c.tenantID)
	})
	if err != nil {
		return "", err
	}
	id, err := bulkImportRequireSingleID(entityType, name, ids)
	if err != nil {
		return "", err
	}
	if id == "" {
		id = uuid.NewString()
		data, err := buildInsert(id, name)
		if err != nil {
			return "", err
		}
		if _, err := dbkit.Model(ctx, table).Data(data).Insert(); err != nil {
			return "", fmt.Errorf("auto-create %s %q: %w", entityType, name, err)
		}
		c.recordCreated(entityType, name, rowNum, id)
	}
	cache[key] = id
	return id, nil
}

func (c *bulkImportRefCache) resolveEmploymentContract(ctx context.Context, name string, rowNum int) (string, error) {
	_ = rowNum
	name = strings.TrimSpace(name)
	if name == "" {
		return "", fmt.Errorf("employment_contract_name is required")
	}
	key := bulkImportNormName(name)
	if id, ok := c.employmentContract[key]; ok {
		return id, nil
	}
	ids, err := bulkImportLookupIDsByName(ctx, "tbl_employment_contract", name, func(m *gdb.Model) *gdb.Model {
		return m.Where("tenant_id", c.tenantID)
	})
	if err != nil {
		return "", err
	}
	id, err := bulkImportRequireSingleID("employment contract type", name, ids)
	if err != nil {
		return "", err
	}
	if id == "" {
		return "", fmt.Errorf("employment contract type %q not found — check spelling or create it first in Settings → Employment Contracts", name)
	}
	c.employmentContract[key] = id
	return id, nil
}

func (c *bulkImportRefCache) resolveRow(ctx context.Context, row map[string]string, rowNum int) (*bulkImportResolvedIDs, error) {
	out := &bulkImportResolvedIDs{}
	var err error

	if out.PlantID, err = c.resolvePlant(ctx, row["plant_name"], rowNum); err != nil {
		return nil, err
	}
	if out.DepartmentID, err = c.resolveDepartment(ctx, out.PlantID, row["department_name"], rowNum); err != nil {
		return nil, err
	}
	if out.LineID, err = c.resolveProductionLine(ctx, out.PlantID, out.DepartmentID, row["production_line_name"], rowNum); err != nil {
		return nil, err
	}
	if out.EmploymentContractID, err = c.resolveEmploymentContract(ctx, row["employment_contract_name"], rowNum); err != nil {
		return nil, err
	}
	if out.NationalityID, err = c.resolveNationality(ctx, row["nationality_name"], rowNum); err != nil {
		return nil, err
	}
	if out.ShiftID, err = c.resolveShift(ctx, row["shift_name"], rowNum); err != nil {
		return nil, err
	}
	if out.GradeID, err = c.resolveGrade(ctx, row["grade_name"], rowNum); err != nil {
		return nil, err
	}
	if out.PositionID, err = c.resolvePosition(ctx, row["position_name"], rowNum); err != nil {
		return nil, err
	}
	if out.SkillID, err = c.resolveSkill(ctx, row["skill_name"], rowNum); err != nil {
		return nil, err
	}
	return out, nil
}
