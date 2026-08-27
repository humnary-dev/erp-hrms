// Package ocr extracts text from uploaded employee documents by shelling out to Tesseract — the
// same self-hosted, no-PII-egress model utility/pdfconvert uses for LibreOffice. Detection here is
// best-effort: detected values are returned to the uploader as editable suggestions, never stored
// without a human confirming them (see documents_service.go Detect / Upload).
//
// Local dev (macOS): `brew install tesseract` (and `tesseract-lang` for Khmer) puts `tesseract` on
// PATH at /opt/homebrew/bin/tesseract; if it isn't on PATH, set OCR_TESSERACT_BIN. PDF input needs
// `brew install poppler` for `pdftoppm` (or set OCR_PDFTOPPM_BIN). Production (Linux container):
// install the `tesseract-ocr` package so `tesseract` resolves on PATH, no env var needed. If
// neither is available the detect endpoint degrades gracefully — it returns empty fields and the
// uploader types them by hand (documents_service.go treats a missing binary as a soft no-detection,
// never a 500), so Tesseract is an optional runtime enhancement, not a hard dependency.
package ocr

import (
	"bytes"
	"context"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

// MaxOCRDuration bounds a single OCR run — an uploaded file is untrusted input feeding an external
// subprocess, so a hang (malformed image, Tesseract looping on noise) must not hold a request open
// indefinitely. Matches pdfconvert's defensive stance.
const MaxOCRDuration = 20 * time.Second

// Sentinel errors the service layer maps to a graceful empty detection (not a 500). Real subprocess
// failures (non-zero exit, write errors) are returned as wrapped errors and DO surface as 500s.
var (
	ErrTesseractNotFound = fmt.Errorf("ocr: tesseract binary not found on PATH — set OCR_TESSERACT_BIN")
	ErrPDFToppmNotFound  = fmt.Errorf("ocr: pdftoppm binary not found on PATH — PDF OCR unavailable (set OCR_PDFTOPPM_BIN or install poppler)")
	ErrUnsupportedMime   = fmt.Errorf("ocr: unsupported mime type — only images and PDF are OCR-able")
)

// tesseractPath resolves the Tesseract executable: an explicit override first (for envs where it
// isn't on PATH), falling back to PATH lookup — the standard binary name on Linux distros where the
// `tesseract-ocr` package is installed.
func tesseractPath() (string, error) {
	if override := os.Getenv("OCR_TESSERACT_BIN"); override != "" {
		return override, nil
	}
	if path, err := exec.LookPath("tesseract"); err == nil {
		return path, nil
	}
	return "", ErrTesseractNotFound
}

// pdftoppmPath resolves poppler's pdftoppm the same way; optional — only needed for PDF input.
func pdftoppmPath() (string, error) {
	if override := os.Getenv("OCR_PDFTOPPM_BIN"); override != "" {
		return override, nil
	}
	if path, err := exec.LookPath("pdftoppm"); err == nil {
		return path, nil
	}
	return "", ErrPDFToppmNotFound
}

// OCRImage runs Tesseract on a single image's bytes and returns the recognized text. filename only
// carries the extension (Tesseract dispatches on it); content is what's actually OCR'd. Runs in an
// isolated temp dir per call, cleaned up before returning.
func OCRImage(ctx context.Context, filename string, content []byte) (string, error) {
	bin, err := tesseractPath()
	if err != nil {
		return "", err
	}

	ext := filepath.Ext(filename)
	if !isImageExt(ext) {
		return "", fmt.Errorf("ocr: not an image extension %q", ext)
	}

	workDir, err := os.MkdirTemp("", "ocr-img-*")
	if err != nil {
		return "", fmt.Errorf("ocr: create temp dir: %w", err)
	}
	defer os.RemoveAll(workDir)

	srcPath := filepath.Join(workDir, "source"+ext)
	if err := os.WriteFile(srcPath, content, 0o600); err != nil {
		return "", fmt.Errorf("ocr: write source image: %w", err)
	}

	ctx, cancel := context.WithTimeout(ctx, MaxOCRDuration)
	defer cancel()

	// --psm 6 = assume a single uniform block of text (robust default for ID-card scans that aren't
	// a single line nor a full page of columns). Output to stdout so we don't manage a .txt file.
	// -l eng keeps the language pack to one we know ships with base tesseract; adding +khm requires
	// tesseract-ocr-khm which may be absent, so we don't request it by default.
	cmd := exec.CommandContext(ctx, bin, srcPath, "stdout", "--psm", "6", "-l", "eng")
	var stdout, stderr bytes.Buffer
	cmd.Stdout = &stdout
	cmd.Stderr = &stderr
	if err := cmd.Run(); err != nil {
		return "", fmt.Errorf("ocr: tesseract failed: %w (stderr: %s)", err, stderr.String())
	}
	return stdout.String(), nil
}

// OCRFile dispatches on mime type: images go straight to Tesseract; PDFs are rasterized to a PNG of
// the first page via pdftoppm first (Tesseract can't read PDF), then OCR'd; anything else is
// unsupported. The mime check is authoritative over the filename extension so a .png-named PDF or a
// wrong-content-type upload is handled by what the client actually sent.
func OCRFile(ctx context.Context, filename string, content []byte, mime string) (string, error) {
	mime = strings.ToLower(strings.TrimSpace(mime))
	switch {
	case isImageMime(mime), isImageExt(filepath.Ext(filename)) && mime == "":
		return OCRImage(ctx, filename, content)

	case mime == "application/pdf" || strings.EqualFold(filepath.Ext(filename), ".pdf"):
		ppm, err := pdftoppmPath()
		if err != nil {
			return "", err
		}
		workDir, err := os.MkdirTemp("", "ocr-pdf-*")
		if err != nil {
			return "", fmt.Errorf("ocr: create temp dir: %w", err)
		}
		defer os.RemoveAll(workDir)

		srcPath := filepath.Join(workDir, "source.pdf")
		if err := os.WriteFile(srcPath, content, 0o600); err != nil {
			return "", fmt.Errorf("ocr: write source pdf: %w", err)
		}

		ctx, cancel := context.WithTimeout(ctx, MaxOCRDuration)
		defer cancel()
		// -png -r 200 -l 1 = render only the first page at 200 DPI (ID documents are single-page;
		// later pages of a multipage upload aren't worth the OCR time for field detection). Output
		// prefix `page` → page-1.png.
		cmd := exec.CommandContext(ctx, ppm, "-png", "-r", "200", "-l", "1", srcPath, filepath.Join(workDir, "page"))
		var stderr bytes.Buffer
		cmd.Stderr = &stderr
		if err := cmd.Run(); err != nil {
			return "", fmt.Errorf("ocr: pdftoppm failed: %w (stderr: %s)", err, stderr.String())
		}

		imgPath := filepath.Join(workDir, "page-1.png")
		imgBytes, err := os.ReadFile(imgPath)
		if err != nil {
			return "", fmt.Errorf("ocr: pdftoppm produced no first page: %w", err)
		}
		return OCRImage(ctx, "page.png", imgBytes)

	default:
		return "", ErrUnsupportedMime
	}
}

func isImageExt(ext string) bool {
	switch strings.ToLower(ext) {
	case ".png", ".jpg", ".jpeg", ".tif", ".tiff", ".bmp", ".gif", ".webp":
		return true
	}
	return false
}

func isImageMime(mime string) bool {
	switch mime {
	case "image/png", "image/jpeg", "image/jpg", "image/tiff", "image/bmp", "image/gif", "image/webp":
		return true
	}
	// image/* with parameters, e.g. "image/png; charset=..."
	if strings.HasPrefix(mime, "image/") {
		return true
	}
	return false
}
