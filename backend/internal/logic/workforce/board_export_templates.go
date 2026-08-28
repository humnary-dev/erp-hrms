package workforce

import (
	"bytes"
	"context"
	"encoding/csv"
	"fmt"
	"io"

	"github.com/xuri/excelize/v2"

	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/utility/storage"
)

const (
	TemplateTypePositionCompensationExport = "POSITION_COMPENSATION_EXPORT"
	TemplateTypeTransferExport             = "TRANSFER_EXPORT"
	TemplateTypeTerminationExport          = "TERMINATION_EXPORT"
	TemplateTypeDisciplinaryBoardExport    = "DISCIPLINARY_BOARD_EXPORT"
	TemplateTypeEmployeeUnionExport        = "EMPLOYEE_UNION_EXPORT"
	TemplateTypeEmployeeDocumentExport     = "EMPLOYEE_DOCUMENT_EXPORT"
	TemplateTypeEmployeeContractExport     = "EMPLOYEE_CONTRACT_EXPORT"
)

type boardExportConfig struct {
	TemplateType        string
	DefaultColumns      []string
	DefaultHeaderTitles []string
	SheetName           string
}

func loadBoardExportTemplateKey(ctx context.Context, templateType string) string {
	tplRow, err := dbkit.Model(ctx, "tbl_template").
		Where("type", templateType).
		Where("is_current", true).
		One()
	if err != nil || tplRow.IsEmpty() {
		return ""
	}
	return tplRow["path"].String()
}

// generateBoardExportFile builds CSV or XLSX bytes for a board export. CSV always uses the
// default column keys/headers; Excel uses the uploaded template's header row when one exists,
// matching the EMPLOYEE_LIST export pattern in employee_registry_export.go.
func generateBoardExportFile(
	ctx context.Context,
	cfg boardExportConfig,
	format string,
	rowCount int,
	resolveRow func(rowIndex int, colHeader string) any,
) ([]byte, bool, error) {
	if format == "csv" {
		buf := &bytes.Buffer{}
		w := csv.NewWriter(buf)
		if err := w.Write(cfg.DefaultHeaderTitles); err != nil {
			return nil, true, fmt.Errorf("board export csv header: %w", err)
		}
		for rowIdx := 0; rowIdx < rowCount; rowIdx++ {
			row := make([]string, len(cfg.DefaultColumns))
			for i, col := range cfg.DefaultColumns {
				row[i] = fmt.Sprintf("%v", resolveRow(rowIdx, col))
			}
			if err := w.Write(row); err != nil {
				return nil, true, fmt.Errorf("board export csv row: %w", err)
			}
		}
		w.Flush()
		if err := w.Error(); err != nil {
			return nil, true, fmt.Errorf("board export flush csv: %w", err)
		}
		return buf.Bytes(), true, nil
	}

	templateKey := loadBoardExportTemplateKey(ctx, cfg.TemplateType)
	if templateKey != "" {
		if bytes, ok := fillBoardExportFromTemplate(ctx, templateKey, rowCount, resolveRow); ok {
			return bytes, false, nil
		}
	}

	f := excelize.NewFile()
	sheetName := cfg.SheetName
	f.SetSheetName("Sheet1", sheetName)
	for colIdx, title := range cfg.DefaultHeaderTitles {
		cell, _ := excelize.CoordinatesToCellName(colIdx+1, 1)
		f.SetCellValue(sheetName, cell, title)
	}
	for rowIdx := 0; rowIdx < rowCount; rowIdx++ {
		excelRowIdx := rowIdx + 2
		for colIdx, colKey := range cfg.DefaultColumns {
			cell, _ := excelize.CoordinatesToCellName(colIdx+1, excelRowIdx)
			f.SetCellValue(sheetName, cell, resolveRow(rowIdx, colKey))
		}
	}
	buf := &bytes.Buffer{}
	if err := f.Write(buf); err != nil {
		return nil, false, fmt.Errorf("board export write excel: %w", err)
	}
	return buf.Bytes(), false, nil
}

func fillBoardExportFromTemplate(
	ctx context.Context,
	templateKey string,
	rowCount int,
	resolveRow func(rowIndex int, colHeader string) any,
) ([]byte, bool) {
	tplReader, err := storage.Download(ctx, templateKey)
	if err != nil {
		return nil, false
	}
	defer tplReader.Close()
	tplContent, err := io.ReadAll(tplReader)
	if err != nil {
		return nil, false
	}
	tplFile, err := excelize.OpenReader(bytes.NewReader(tplContent))
	if err != nil {
		return nil, false
	}
	sheets := tplFile.GetSheetList()
	if len(sheets) == 0 {
		return nil, false
	}
	sheetName := sheets[0]
	tplRows, err := tplFile.GetRows(sheetName)
	if err != nil || len(tplRows) == 0 {
		return nil, false
	}
	headerRow := tplRows[0]
	for rowIdx := 0; rowIdx < rowCount; rowIdx++ {
		excelRowIdx := rowIdx + 2
		for colIdx, colHeader := range headerRow {
			cellName, _ := excelize.CoordinatesToCellName(colIdx+1, excelRowIdx)
			val := resolveRow(rowIdx, colHeader)
			tplFile.SetCellValue(sheetName, cellName, val)
		}
	}
	buf := &bytes.Buffer{}
	if err := tplFile.Write(buf); err != nil {
		return nil, false
	}
	return buf.Bytes(), true
}
