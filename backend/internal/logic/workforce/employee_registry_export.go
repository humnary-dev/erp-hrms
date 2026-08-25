package workforce

import (
	"bytes"
	"context"
	"encoding/csv"
	"fmt"
	"io"
	"strings"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/google/uuid"
	"github.com/xuri/excelize/v2"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/audit"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/utility/storage"
)

var defaultExportColumns = []string{
	"emp_code", "badge_no", "full_name", "employee_status", "join_date",
	"department", "plant", "line", "shift", "grade", "position", "employment_contract",
	"basic_wage_monthly", "mobile_primary", "national_id",
}

// Export implements §8's "bulk export requires HR_ADMIN role + reason code entry + is logged as a
// data access event". consts.RoutePermissions restricts the route itself to HR_ADMIN; this function
// enforces the reason code and writes one AuditActionDataExport row per exported employee (rather
// than a single tenant-wide row) because employee_audit_log.employee_id is NOT NULL — which also
// means the export is, correctly, indistinguishable in the audit trail from any other bulk PII
// access: every employee whose record left the system via this path has a row showing exactly that.
// The exported file itself never touches the response body directly — like every other document in this
// module, it's written to the same encrypted object store and handed back as a 30-second presigned
// URL (utility/storage.MaxPresignExpiry), not proxied through the API process.
func (s *employeeRegistryService) Export(ctx context.Context, req *v1.EmployeeExportReq) (*v1.EmployeeExportRes, error) {
	if req.ReasonCode == "" {
		return nil, apierr.Validation("reason_code is required for bulk export")
	}

	var (
		fileBytes   []byte
		rowCount    int
		isCsv       bool
		templateKey string
	)

	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		// Look up current EMPLOYEE_LIST template if one exists for this tenant
		tplRow, err := dbkit.Model(ctx, "tbl_template").
			Where("type", "EMPLOYEE_LIST").
			Where("is_current", true).
			One()
		if err == nil && !tplRow.IsEmpty() {
			templateKey = tplRow["path"].String()
		}

		base := dbkit.Model(ctx, "employees").Where("is_archived", false)
		base = dbkit.ScopeEmployees(ctx, base)
		if len(req.EmployeeIDs) > 0 {
			base = base.WhereIn("id", req.EmployeeIDs)
		} else {
			if req.PlantID != "" {
				base = base.Where("plant_id", req.PlantID)
			}
			if req.DepartmentID != "" {
				base = base.Where("department_id", req.DepartmentID)
			}
			if req.EmployeeStatus != "" {
				base = base.Where("employee_status", req.EmployeeStatus)
			}
		}

		rows, err := base.OrderAsc("emp_code").All()
		if err != nil {
			return fmt.Errorf("export employees: query: %w", err)
		}
		items, err := mapEmployeeListItems(ctx, rows)
		if err != nil {
			return err
		}
		rowCount = len(items)

		rowMap := make(map[string]gdb.Record, len(rows))
		for _, r := range rows {
			rowMap[r["id"].String()] = r
		}

		for _, item := range items {
			if err := audit.LogRecordAction(ctx, item.ID, consts.AuditActionDataExport,
				"bulk export, reason: "+req.ReasonCode); err != nil {
				return err
			}
		}

		if req.Format == "csv" {
			isCsv = true
			buf := &bytes.Buffer{}
			w := csv.NewWriter(buf)
			if err := w.Write(defaultExportColumns); err != nil {
				return fmt.Errorf("export employees: write csv header: %w", err)
			}
			for _, item := range items {
				r := rowMap[item.ID]
				csvRow := make([]string, len(defaultExportColumns))
				for i, col := range defaultExportColumns {
					csvRow[i] = fmt.Sprintf("%v", resolveEmployeeField(item, r, col))
				}
				if err := w.Write(csvRow); err != nil {
					return fmt.Errorf("export employees: write csv row: %w", err)
				}
			}
			w.Flush()
			if err := w.Error(); err != nil {
				return fmt.Errorf("export employees: flush csv: %w", err)
			}
			fileBytes = buf.Bytes()
			return nil
		}

		// Excel format export (default)
		var excelGenerated []byte

		// Try using the uploaded template if available
		if templateKey != "" {
			tplReader, err := storage.Download(ctx, templateKey)
			if err == nil {
				defer tplReader.Close()
				tplContent, err := io.ReadAll(tplReader)
				if err == nil {
					tplFile, err := excelize.OpenReader(bytes.NewReader(tplContent))
					if err == nil {
						sheets := tplFile.GetSheetList()
						if len(sheets) > 0 {
							sheetName := sheets[0]
							tplRows, err := tplFile.GetRows(sheetName)
							if err == nil && len(tplRows) > 0 {
								headerRow := tplRows[0]
								for rowIdx, item := range items {
									r := rowMap[item.ID]
									excelRowIdx := rowIdx + 2
									for colIdx, colHeader := range headerRow {
										cellName, _ := excelize.CoordinatesToCellName(colIdx+1, excelRowIdx)
										val := resolveEmployeeField(item, r, colHeader)
										tplFile.SetCellValue(sheetName, cellName, val)
									}
								}
								buf := &bytes.Buffer{}
								if err := tplFile.Write(buf); err == nil {
									excelGenerated = buf.Bytes()
								}
							}
						}
					}
				}
			}
		}

		// Fallback to standard styled Excel generation if no template or template generation failed
		if len(excelGenerated) == 0 {
			f := excelize.NewFile()
			sheetName := "Employee List"
			f.SetSheetName("Sheet1", sheetName)

			headerTitles := []string{
				"Emp Code", "Badge No", "Full Name", "Status", "Join Date",
				"Department", "Plant", "Line", "Shift", "Grade", "Position", "Contract Type",
				"Basic Wage", "Mobile Primary", "National ID",
			}

			headerStyle, err := f.NewStyle(&excelize.Style{
				Font: &excelize.Font{Bold: true, Color: "#FFFFFF", Size: 11},
				Fill: excelize.Fill{Type: "pattern", Color: []string{"#0D9488"}, Pattern: 1},
				Alignment: &excelize.Alignment{
					Horizontal: "center",
					Vertical:   "center",
				},
				Border: []excelize.Border{
					{Type: "left", Color: "#CCCCCC", Style: 1},
					{Type: "right", Color: "#CCCCCC", Style: 1},
					{Type: "top", Color: "#CCCCCC", Style: 1},
					{Type: "bottom", Color: "#CCCCCC", Style: 1},
				},
			})
			if err == nil {
				f.SetRowStyle(sheetName, 1, 1, headerStyle)
			}
			f.SetRowHeight(sheetName, 1, 26)

			for colIdx, title := range headerTitles {
				cell, _ := excelize.CoordinatesToCellName(colIdx+1, 1)
				f.SetCellValue(sheetName, cell, title)
			}

			for rowIdx, item := range items {
				r := rowMap[item.ID]
				excelRowIdx := rowIdx + 2
				f.SetRowHeight(sheetName, excelRowIdx, 20)
				for colIdx, colKey := range defaultExportColumns {
					cell, _ := excelize.CoordinatesToCellName(colIdx+1, excelRowIdx)
					val := resolveEmployeeField(item, r, colKey)
					f.SetCellValue(sheetName, cell, val)
				}
			}

			for colIdx := range defaultExportColumns {
				colLetter, _ := excelize.ColumnNumberToName(colIdx + 1)
				f.SetColWidth(sheetName, colLetter, colLetter, 18)
			}

			buf := &bytes.Buffer{}
			if err := f.Write(buf); err != nil {
				return fmt.Errorf("export employees: write excel: %w", err)
			}
			excelGenerated = buf.Bytes()
		}

		fileBytes = excelGenerated
		return nil
	})
	if err != nil {
		return nil, err
	}

	ext := "xlsx"
	mime := "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
	if isCsv {
		ext = "csv"
		mime = "text/csv"
	}

	objectKey := fmt.Sprintf("tenants/%s/exports/%s-employees.%s", reqctx.TenantID(ctx), uuid.NewString(), ext)
	if _, err := storage.Upload(ctx, objectKey, bytes.NewReader(fileBytes), int64(len(fileBytes)), mime); err != nil {
		return nil, apierr.Internal("export upload failed: " + err.Error())
	}
	url, err := storage.PresignedDownloadURL(ctx, objectKey)
	if err != nil {
		return nil, apierr.Internal("export presign failed: " + err.Error())
	}

	return &v1.EmployeeExportRes{URL: url, ExpiresIn: 30, RowCount: rowCount}, nil
}

func normalizeColName(colName string) string {
	s := strings.ToLower(strings.TrimSpace(colName))
	s = strings.ReplaceAll(s, " ", "")
	s = strings.ReplaceAll(s, "_", "")
	s = strings.ReplaceAll(s, "-", "")
	return s
}

func resolveEmployeeField(item v1.EmployeeListItem, raw gdb.Record, colName string) any {
	norm := normalizeColName(colName)
	switch norm {
	case "empcode", "code", "employeecode", "លេខបុគ្គលិក", "员工编号", "工号":
		return item.EmpCode
	case "badgeno", "badge", "កាត", "工牌号":
		return item.BadgeNo
	case "fullname", "name", "employeename", "ឈ្មោះ", "ឈ្មោះពេញ", "姓名":
		return item.FullName
	case "employeestatus", "status", "ស្ថានភាព", "状态":
		return item.EmployeeStatus
	case "joindate", "hiredate", "ថ្ងៃចូលធ្វើការ", "入职日期":
		return item.JoinDate
	case "department", "dept", "ផ្នែក", "部门":
		return refName(item.Department)
	case "plant", "factory", "រោងចក្រ", "工厂", "厂区":
		return refName(item.Plant)
	case "line", "productionline", "ខ្សែចង្វាក់ផលិតកម្ម", "产线":
		return refName(item.Line)
	case "shift", "វេនការងារ", "班次":
		return refName(item.Shift)
	case "grade", "កម្រិត", "职级":
		return refName(item.Grade)
	case "position", "jobtitle", "តួនាទី", "职位":
		return refName(item.Position)
	case "employmentcontract", "contract", "contracttype", "កិច្ចសន្យា", "合同类型":
		return refName(item.EmploymentContract)
	case "basicwage", "basicwagemonthly", "salary", "ប្រាក់ឈ្នួលគោល", "基本工资":
		if item.BasicWageMonthly > 0 {
			return item.BasicWageMonthly
		}
		return ""
	case "overtimewage", "overtimebasicwagemonthly", "ប្រាក់ថែមម៉ោងគោល", "加班基数":
		if item.OvertimeBasicWageMonthly > 0 {
			return item.OvertimeBasicWageMonthly
		}
		return ""
	case "costcenter", "មជ្ឈមណ្ឌលចំណាយ", "成本中心":
		return refName(item.CostCenter)
	case "mobile", "mobileprimary", "phone", "លេខទូរស័ព្ទ", "手机号":
		if raw != nil && raw["mobile_primary"].String() != "" {
			return raw["mobile_primary"].String()
		}
		return item.MobilePrimary
	case "mobilesecondary", "secondaryphone":
		if raw != nil {
			return raw["mobile_secondary"].String()
		}
		return ""
	case "dob", "dateofbirth", "birthdate", "ថ្ងៃខែឆ្នាំកំណើត", "出生日期":
		if raw != nil {
			return raw["date_of_birth"].String()
		}
		return ""
	case "gender", "sex", "ភេទ", "性别":
		if raw != nil {
			return raw["gender"].String()
		}
		return ""
	case "nationalid", "nid", "អត្តសញ្ញាណប័ណ្ណ", "身份证号":
		if raw != nil {
			return raw["national_id"].String()
		}
		return ""
	case "nssfno", "nssf", "លេខបសស", "社保号":
		if raw != nil && raw["nssf_no"].String() != "" {
			return raw["nssf_no"].String()
		}
		return item.NssfNo
	case "maritalstatus", "ស្ថានភាពអាពាហ៍ពិពាហ៍", "婚姻状况":
		if raw != nil {
			return raw["marital_status"].String()
		}
		return ""
	case "address", "addressline1", "អាសយដ្ឋាន", "地址":
		if raw != nil {
			return raw["address_line1"].String()
		}
		return ""
	case "createdat", "registeredat":
		return item.CreatedAt
	default:
		if raw != nil && raw[colName] != nil {
			return raw[colName].String()
		}
		return ""
	}
}

func refName(ref *v1.RefBrief) string {
	if ref == nil {
		return ""
	}
	return ref.Name
}
