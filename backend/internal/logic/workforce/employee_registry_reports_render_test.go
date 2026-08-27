//go:build render_idcard

// Render verification for the Employee ID Card report. LibreOffice's HTML->PDF filter
// (pdfconvert.ToPDF) silently drops CSS that works in a browser (div borders, max-width/max-height
// on <img>, nested-table width:100%), so the only trustworthy check of the landscape A4 / 3-per-row
// / 200x300-photo layout is to render the actual PDF and look at it. This test does that: it builds
// a 4-card bulk sheet (3-per-row + a 1-card final row, exercising the partial-row padding) with the
// first card carrying a real 200x300 photo and the rest empty photo cells, runs it through the same
// pdfconvert.ToPDF the production path uses, rasterizes the PDF to PNG via pdftoppm, and writes the
// PNGs to a temp dir whose path it logs — run with:
//
//	PDFCONVERT_LIBREOFFICE_BIN=/Applications/LibreOffice.app/Contents/MacOS/soffice \
//	  go test -tags render_idcard -run TestIDCardRender ./internal/logic/workforce/ -v
//
// then Read the logged PNG path(s) to inspect the layout. It is build-tagged so it never runs in the
// normal `go test ./...` suite (it shells out to LibreOffice + poppler and is for human eyeballing).
package workforce

import (
	"bytes"
	"context"
	"encoding/base64"
	"image"
	"image/color"
	"image/png"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"github.com/factoryhrms/hrms-backend/utility/pdfconvert"
)

// syntheticPhotoDataURI builds a solid 200x300 PNG and returns it as a data: URI, so the render can
// show a real photo-sized image without needing MinIO/storage — the same dimensions the production
// path embeds via downloadAsDataURI for an employee's uploaded photo.
func syntheticPhotoDataURI(t *testing.T) string {
	t.Helper()
	img := image.NewRGBA(image.Rect(0, 0, 200, 300))
	// A flat teal fill with a simple two-tone split so the photo's bounds are obvious in the render.
	for y := 0; y < 300; y++ {
		c := color.RGBA{R: 45, G: 120, B: 130, A: 255}
		if y >= 150 {
			c = color.RGBA{R: 30, G: 90, B: 100, A: 255}
		}
		for x := 0; x < 200; x++ {
			img.Set(x, y, c)
		}
	}
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		t.Fatalf("encode synthetic photo: %v", err)
	}
	return "data:image/png;base64," + base64.StdEncoding.EncodeToString(buf.Bytes())
}

// resolveBin returns the binary path for name, honoring an env override, else exec.LookPath. Skips
// the test (not fails) when the binary is unavailable — this test only matters where render tooling
// is installed.
func resolveBin(t *testing.T, envVar, name string) string {
	t.Helper()
	if v := os.Getenv(envVar); v != "" {
		return v
	}
	if p, err := exec.LookPath(name); err == nil {
		return p
	}
	t.Skipf("%s (env %s) not found on PATH — skipping render verification", name, envVar)
	return ""
}

func TestIDCardRender(t *testing.T) {
	ctx := context.Background()
	soffice := resolveBin(t, "PDFCONVERT_LIBREOFFICE_BIN", "soffice")
	pdftoppm := resolveBin(t, "OCR_PDFTOPPM_BIN", "pdftoppm")
	_ = soffice // pdfconvert reads PDFCONVERT_LIBREOFFICE_BIN itself; ensure it's set for the call
	if os.Getenv("PDFCONVERT_LIBREOFFICE_BIN") == "" {
		os.Setenv("PDFCONVERT_LIBREOFFICE_BIN", soffice)
	}

	photoURI := syntheticPhotoDataURI(t)
	branding := idCardBranding{
		NameEN: "Garment Manufacturing Co., Ltd.",
		NameKM: "ក្រុមហ៊ុន ផលិតកម្ម សម្លៀកបំពាក់",
		// LogoData left empty — the logo cell is independent of the layout changes under test.
	}

	mocks := []*employeeReportData{
		{EmpCode: "EMP-0001", FullName: "Sok Dara", PreferredName: "សុខ ដារា", JoinDate: "2024-03-15", Line: "Line A", Position: "Sewing Operator", PlantID: "", PhotoURL: ""},
		{EmpCode: "EMP-0002", FullName: "Chanthy Soeung", PreferredName: "ច័ន្ថី សឺង", JoinDate: "2023-11-02", Line: "Line B", Position: "Quality Checker", PlantID: "", PhotoURL: ""},
		{EmpCode: "EMP-0003", FullName: "Rotha Kim", PreferredName: "រតនា គឹម", JoinDate: "2025-01-20", Line: "Line A", Position: "Packing Helper", PlantID: "", PhotoURL: ""},
		{EmpCode: "EMP-0004", FullName: "Vibol Pech", PreferredName: "វិបុល ពេជ", JoinDate: "2024-07-08", Line: "Line C", Position: "Iron Operator", PlantID: "", PhotoURL: ""},
	}

	// Assemble the bulk sheet exactly as IDCardPrint's >1 branch does: 3 cards per row, each card's
	// border + 15px padding coming from the sheet-table's HTML attributes, the final short row padded
	// with empty <td>s. Card #0 gets a real 200x300 photo injected over the empty-cell marker so the
	// render shows the actual image sizing — the substitution is faithful because buildIDCard emits
	// that exact <td class="photo-cell empty" rowspan="6">No Photo</td> string when PhotoURL is empty.
	const cardsPerRow = 3
	emptyPhotoCell := `<td class="photo-cell empty" rowspan="6">No Photo</td>`
	photoCell := `<td class="photo-cell" rowspan="6"><img class="photo-img" width="200" height="300" src="` + photoURI + `" alt="photo"></td>`

	var body bytes.Buffer
	body.WriteString(`<table class="sheet-table" border="1" cellpadding="15" cellspacing="8">`)
	var row []string
	flushRow := func(cells []string) {
		body.WriteString("\n    <tr>")
		for _, c := range cells {
			body.WriteString("<td>" + c + "</td>")
		}
		for i := len(cells); i < cardsPerRow; i++ {
			body.WriteString("<td></td>")
		}
		body.WriteString("</tr>")
	}
	for i, data := range mocks {
		card := buildIDCard(ctx, branding, data)
		if i == 0 {
			card = strings.Replace(card, emptyPhotoCell, photoCell, 1)
		}
		row = append(row, card)
		if len(row) == cardsPerRow {
			flushRow(row)
			row = nil
		}
	}
	if len(row) > 0 {
		flushRow(row)
	}
	body.WriteString("\n  </table>")

	htmlContent := `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>` + idCardCSS + `</style>
</head>
<body>
  ` + body.String() + `
</body>
</html>`

	pdfBytes, err := pdfconvert.ToPDF(ctx, "id-card-render.html", []byte(htmlContent))
	if err != nil {
		t.Fatalf("pdfconvert.ToPDF: %v", err)
	}

	// Persistent output dir (not t.TempDir, which is removed when the test exits) so the PNGs can be
	// opened/Read after the run to inspect the layout.
	outDir := filepath.Join(os.TempDir(), "idcard-render")
	if err := os.MkdirAll(outDir, 0o755); err != nil {
		t.Fatalf("mkdir out dir: %v", err)
	}
	pdfPath := filepath.Join(outDir, "id-card-render.pdf")
	if err := os.WriteFile(pdfPath, pdfBytes, 0o644); err != nil {
		t.Fatalf("write pdf: %v", err)
	}

	// -r 100 gives ~100dpi PNGs: large enough to read text/layout, small enough to Read back. pdftoppm
	// writes one PNG per page with a -N suffix (id-card-render-1.png, -2.png, ...).
	cmd := exec.CommandContext(ctx, pdftoppm, "-png", "-r", "100", pdfPath, filepath.Join(outDir, "page"))
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("pdftoppm: %v\n%s", err, out)
	}

	entries, err := os.ReadDir(outDir)
	if err != nil {
		t.Fatalf("read out dir: %v", err)
	}
	var pngs []string
	for _, e := range entries {
		if strings.HasSuffix(e.Name(), ".png") {
			pngs = append(pngs, filepath.Join(outDir, e.Name()))
		}
	}
	if len(pngs) == 0 {
		t.Fatalf("pdftoppm produced no PNGs in %s", outDir)
	}
	t.Logf("rendered %d page(s); PDF=%s", len(pngs), pdfPath)
	for _, p := range pngs {
		t.Logf("PNG: %s", p)
	}
}