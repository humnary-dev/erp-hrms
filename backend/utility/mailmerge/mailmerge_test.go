package mailmerge_test

import (
	"archive/zip"
	"bytes"
	"context"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"github.com/factoryhrms/hrms-backend/utility/mailmerge"
	"github.com/factoryhrms/hrms-backend/utility/pdfconvert"
)

// createMockArchive builds an in-memory zip archive with a single XML member.
func createMockArchive(t *testing.T, memberName, xmlContent string) []byte {
	t.Helper()
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	w, err := zw.Create(memberName)
	if err != nil {
		t.Fatalf("create zip member %s: %v", memberName, err)
	}
	if _, err := w.Write([]byte(xmlContent)); err != nil {
		t.Fatalf("write zip member %s: %v", memberName, err)
	}
	if err := zw.Close(); err != nil {
		t.Fatalf("close zip writer: %v", err)
	}
	return buf.Bytes()
}

// readZipMember extracts a specific member from a zip archive.
func readZipMember(t *testing.T, zipBytes []byte, memberName string) string {
	t.Helper()
	zr, err := zip.NewReader(bytes.NewReader(zipBytes), int64(len(zipBytes)))
	if err != nil {
		t.Fatalf("open zip: %v", err)
	}
	for _, f := range zr.File {
		if f.Name == memberName {
			rc, err := f.Open()
			if err != nil {
				t.Fatalf("open member %s: %v", memberName, err)
			}
			defer rc.Close()
			b, err := io.ReadAll(rc)
			if err != nil {
				t.Fatalf("read member %s: %v", memberName, err)
			}
			return string(b)
		}
	}
	t.Fatalf("member %s not found in zip", memberName)
	return ""
}

func TestMerge_ODT_TrilingualAndFormatting(t *testing.T) {
	xmlContent := `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
                         xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"
                         xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0">
  <office:body>
    <office:text>
      <text:p text:style-name="P1"><text:span text:style-name="Bold">Employee:</text:span> {{employee_name}}</text:p>
      <text:p><text:span text:style-name="Italic">Position:</text:span> {{position}}</text:p>
      <table:table table:name="Table1">
        <table:table-row>
          <table:table-cell><text:p>{{wage}}</text:p></table:table-cell>
          <table:table-cell><text:p>{{company_name}}</text:p></table:table-cell>
        </table:table-row>
      </table:table>
    </office:text>
  </office:body>
</office:document-content>`

	odtBytes := createMockArchive(t, "content.xml", xmlContent)

	fields := map[string]string{
		"employee_name": "វ៉ាន់ សុខា (Van Sokha) / 张伟",
		"position":      "Senior Machine Operator / ប្រតិបត្តិករម៉ាស៊ីនជាន់ខ្ពស់",
		"wage":          "$450.00 / month (USD & KHR)",
		"company_name":  "Grand Garment Manufacturing <Cambodia> Co., Ltd.",
	}

	merged, ok, err := mailmerge.Merge("contract.odt", odtBytes, fields)
	if err != nil {
		t.Fatalf("Merge failed: %v", err)
	}
	if !ok {
		t.Fatalf("Merge returned ok=false for .odt")
	}

	resultXML := readZipMember(t, merged, "content.xml")

	// Verify Unicode substitutions
	if !strings.Contains(resultXML, "វ៉ាន់ សុខា (Van Sokha) / 张伟") {
		t.Errorf("expected Khmer/Chinese name in output, got:\n%s", resultXML)
	}
	if !strings.Contains(resultXML, "ប្រតិបត្តិករម៉ាស៊ីនជាន់ខ្ពស់") {
		t.Errorf("expected Khmer position in output, got:\n%s", resultXML)
	}
	// Verify XML escaping
	if !strings.Contains(resultXML, "USD &amp; KHR") {
		t.Errorf("expected '&' to be escaped as '&amp;', got:\n%s", resultXML)
	}
	if !strings.Contains(resultXML, "&lt;Cambodia&gt;") {
		t.Errorf("expected '<>' to be escaped as '&lt;&gt;', got:\n%s", resultXML)
	}
	// Verify bold/table XML tags preserved
	if !strings.Contains(resultXML, `<text:span text:style-name="Bold">Employee:</text:span>`) {
		t.Errorf("expected bold style tag preserved")
	}
}

func TestMerge_DOCX_LongStrings(t *testing.T) {
	xmlContent := `<?xml version="1.0" encoding="UTF-8"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p>
      <w:r><w:t>Company: {{company_name}}</w:t></w:r>
      <w:r><w:t>Clause: {{long_clause}}</w:t></w:r>
      <w:r><w:t>Unmatched: {{unmatched_placeholder}}</w:t></w:r>
    </w:p>
  </w:body>
</w:document>`

	docxBytes := createMockArchive(t, "word/document.xml", xmlContent)

	longClause := strings.Repeat("The employee agrees to comply with all safety and labor regulations. ", 15)
	fields := map[string]string{
		"company_name": "Textile Enterprise Co.",
		"long_clause":  longClause,
	}

	merged, ok, err := mailmerge.Merge("employment_contract.docx", docxBytes, fields)
	if err != nil {
		t.Fatalf("Merge failed: %v", err)
	}
	if !ok {
		t.Fatalf("Merge returned ok=false for .docx")
	}

	resultXML := readZipMember(t, merged, "word/document.xml")

	if !strings.Contains(resultXML, longClause) {
		t.Errorf("expected long clause in output")
	}
	if !strings.Contains(resultXML, "{{unmatched_placeholder}}") {
		t.Errorf("expected untouched placeholder {{unmatched_placeholder}}")
	}
}

func TestMerge_DOC_BinaryFallback(t *testing.T) {
	docBytes := []byte("\xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1 binary OLE legacy .doc content")
	fields := map[string]string{
		"employee_name": "John Doe",
	}

	merged, ok, err := mailmerge.Merge("legacy_template.doc", docBytes, fields)
	if err != nil {
		t.Fatalf("expected no error for .doc, got %v", err)
	}
	if ok {
		t.Fatalf("expected ok=false for .doc fallback")
	}
	if !bytes.Equal(merged, docBytes) {
		t.Fatalf("expected original content byte-for-byte on fallback")
	}
}

func TestMerge_EndToEnd_LibreOffice_PDFConvert(t *testing.T) {
	// Skip if LibreOffice is not installed
	sofficeBin := os.Getenv("PDFCONVERT_LIBREOFFICE_BIN")
	if sofficeBin == "" {
		sofficeBin = "/Applications/LibreOffice.app/Contents/MacOS/soffice"
	}
	if _, err := os.Stat(sofficeBin); os.IsNotExist(err) {
		t.Skip("LibreOffice binary not found, skipping end-to-end PDF conversion test")
	}

	// Create a real minimal ODT document
	// Generate via soffice or write minimal ODF package
	tmpDir := t.TempDir()
	txtPath := filepath.Join(tmpDir, "sample_contract.txt")
	txtContent := "FACTORY HRMS EMPLOYMENT CONTRACT\nEmployee: {{employee_name}}\nPosition: {{position}}\nTrilingual: វ៉ាន់ សុខា / 张伟\nWage: {{wage}}\n"
	if err := os.WriteFile(txtPath, []byte(txtContent), 0644); err != nil {
		t.Fatalf("write txt: %v", err)
	}

	// Convert TXT to ODT via soffice to get a 100% valid ODF document
	cmd := exec.Command(sofficeBin, "--headless", "--convert-to", "odt", "--outdir", tmpDir, txtPath)
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("soffice convert to odt failed: %v, out: %s", err, string(out))
	}

	odtPath := filepath.Join(tmpDir, "sample_contract.odt")
	rawODT, err := os.ReadFile(odtPath)
	if err != nil {
		t.Fatalf("read odt: %v", err)
	}

	// Perform mailmerge with Khmer and Chinese data
	fields := map[string]string{
		"employee_name": "Sokha Van (សុខា)",
		"position":      "Sewing Supervisor / 缝纫主管",
		"wage":          "$500 / month",
	}
	mergedODT, ok, err := mailmerge.Merge("sample_contract.odt", rawODT, fields)
	if err != nil || !ok {
		t.Fatalf("mailmerge failed: %v, ok=%v", err, ok)
	}

	// Convert merged ODT to PDF via pdfconvert
	pdfBytes, err := pdfconvert.ToPDF(context.Background(), "sample_contract.odt", mergedODT)
	if err != nil {
		t.Fatalf("pdfconvert.ToPDF failed: %v", err)
	}

	if len(pdfBytes) < 100 || !bytes.HasPrefix(pdfBytes, []byte("%PDF")) {
		t.Fatalf("output is not a valid PDF header, size=%d", len(pdfBytes))
	}
}
