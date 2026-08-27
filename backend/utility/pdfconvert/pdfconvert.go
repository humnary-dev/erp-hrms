// Package pdfconvert converts .doc/.odt template files to PDF by shelling out to headless
// LibreOffice — see todos/Document_Template_System_backend_frontend.md's Open Design Question 2
// for why: free, self-hosted (matches this product's existing self-hosted licensing model,
// todos/MOD-01/Self_Hosted_Licensing_backend.md), and never sends a tenant's contract text to a
// third party, unlike a hosted conversion API.
//
// Local dev (macOS): LibreOffice.app doesn't put `soffice` on PATH — set
// PDFCONVERT_LIBREOFFICE_BIN=/Applications/LibreOffice.app/Contents/MacOS/soffice. Production
// (Linux container): install the `libreoffice` package so `soffice`/`libreoffice` resolves on PATH,
// no env var needed.
package pdfconvert

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"time"

	"github.com/pdfcpu/pdfcpu/pkg/api"
	"github.com/pdfcpu/pdfcpu/pkg/pdfcpu/model"
)

// MaxConversionDuration bounds how long a single conversion may run before being killed — an
// uploaded file is untrusted input feeding an external subprocess, so a hang (malformed file,
// LibreOffice waiting on a dialog it can't show in headless mode) must not hold a request open
// indefinitely.
const MaxConversionDuration = 30 * time.Second

// binaryPath resolves the LibreOffice executable: an explicit override first (required in
// environments where it isn't on PATH, e.g. this repo's own macOS dev boxes), falling back to
// whichever of soffice/libreoffice PATH resolves — the standard binary name on Linux distros where
// the `libreoffice` package is installed.
func binaryPath() (string, error) {
	if override := os.Getenv("PDFCONVERT_LIBREOFFICE_BIN"); override != "" {
		return override, nil
	}
	for _, name := range []string{"soffice", "libreoffice"} {
		if path, err := exec.LookPath(name); err == nil {
			return path, nil
		}
	}
	return "", fmt.Errorf("pdfconvert: no soffice/libreoffice binary found on PATH — set PDFCONVERT_LIBREOFFICE_BIN")
}

// ToPDF converts one .doc/.odt file's bytes to PDF bytes. filename only needs to carry the
// original extension (LibreOffice's converter dispatches on it); the content is what's actually
// converted. Runs in an isolated temp directory per call, cleaned up before returning.
func ToPDF(ctx context.Context, filename string, content []byte) ([]byte, error) {
	bin, err := binaryPath()
	if err != nil {
		return nil, err
	}

	ext := filepath.Ext(filename)
	if ext != ".doc" && ext != ".docx" && ext != ".odt" && ext != ".html" {
		return nil, fmt.Errorf("pdfconvert: unsupported source extension %q — expected .doc, .docx, .odt, or .html", ext)
	}

	workDir, err := os.MkdirTemp("", "pdfconvert-*")
	if err != nil {
		return nil, fmt.Errorf("pdfconvert: create temp dir: %w", err)
	}
	defer os.RemoveAll(workDir)

	srcPath := filepath.Join(workDir, "source"+ext)
	if err := os.WriteFile(srcPath, content, 0o600); err != nil {
		return nil, fmt.Errorf("pdfconvert: write source file: %w", err)
	}

	ctx, cancel := context.WithTimeout(ctx, MaxConversionDuration)
	defer cancel()

	// -env:UserInstallation=file://<workDir>/profile gives each conversion its own LibreOffice user
	// profile directory — without it, concurrent conversions on the same host can collide over the
	// single shared default profile lock.
	cmd := exec.CommandContext(ctx, bin,
		"--headless", "--writer", "--norestore", "--nolockcheck", "--nodefault",
		"-env:UserInstallation=file://"+filepath.Join(workDir, "profile"),
		"--convert-to", "pdf", "--outdir", workDir, srcPath,
	)
	var stderr bytes.Buffer
	cmd.Stderr = &stderr
	if err := cmd.Run(); err != nil {
		return nil, fmt.Errorf("pdfconvert: soffice conversion failed: %w (stderr: %s)", err, stderr.String())
	}

	pdfPath := filepath.Join(workDir, "source.pdf")
	pdfFile, err := os.Open(pdfPath)
	if err != nil {
		return nil, fmt.Errorf("pdfconvert: converted PDF not found (soffice ran but produced no output): %w", err)
	}
	defer pdfFile.Close()

	out, err := io.ReadAll(pdfFile)
	if err != nil {
		return nil, fmt.Errorf("pdfconvert: read converted PDF: %w", err)
	}
	return out, nil
}

// MergePDFs concatenates multiple PDF byte slices into a single PDF byte slice using pdfcpu.
// If pdfByteSlices has length 1, it returns the slice directly without unnecessary re-processing.
func MergePDFs(pdfByteSlices [][]byte) ([]byte, error) {
	if len(pdfByteSlices) == 0 {
		return nil, fmt.Errorf("pdfconvert: no PDFs to merge")
	}
	if len(pdfByteSlices) == 1 {
		return pdfByteSlices[0], nil
	}

	nonEmpty := make([][]byte, 0, len(pdfByteSlices))
	for _, b := range pdfByteSlices {
		if len(b) > 0 {
			nonEmpty = append(nonEmpty, b)
		}
	}
	if len(nonEmpty) == 0 {
		return nil, fmt.Errorf("pdfconvert: all provided PDF byte slices were empty")
	}
	if len(nonEmpty) == 1 {
		return nonEmpty[0], nil
	}

	readers := make([]io.ReadSeeker, 0, len(nonEmpty))
	for _, b := range nonEmpty {
		readers = append(readers, bytes.NewReader(b))
	}

	var out bytes.Buffer
	conf := model.NewDefaultConfiguration()
	if err := api.MergeRaw(readers, &out, false, conf); err != nil {
		return nil, fmt.Errorf("pdfconvert: merge pdfs failed: %w", err)
	}
	return out.Bytes(), nil
}
