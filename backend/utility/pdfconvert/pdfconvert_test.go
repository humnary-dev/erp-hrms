package pdfconvert

import (
	"context"
	"testing"
)

func TestMergePDFs_EmptyInput(t *testing.T) {
	_, err := MergePDFs(nil)
	if err == nil {
		t.Fatal("expected error for nil slice, got nil")
	}

	_, err = MergePDFs([][]byte{})
	if err == nil {
		t.Fatal("expected error for empty slice, got nil")
	}
}

func TestMergePDFs_SinglePDF(t *testing.T) {
	dummy := []byte("%PDF-1.4 dummy content")
	out, err := MergePDFs([][]byte{dummy})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if string(out) != string(dummy) {
		t.Fatalf("expected untouched dummy bytes, got %s", string(out))
	}
}

func TestMergePDFs_SkipsEmptySlices(t *testing.T) {
	dummy := []byte("%PDF-1.4 dummy content")
	// The empty slice sorts first — a naive "exactly one non-empty reader" fallback that still
	// indexes the original slice list would wrongly return pdfByteSlices[0] (empty) here instead
	// of the one real PDF.
	out, err := MergePDFs([][]byte{{}, dummy})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if string(out) != string(dummy) {
		t.Fatalf("expected the non-empty dummy bytes, got %q", string(out))
	}
}

func TestMergePDFs_MultiplePDFs(t *testing.T) {
	ctx := context.Background()
	html1 := []byte("<html><body><h1>Document 1</h1></body></html>")
	html2 := []byte("<html><body><h1>Document 2</h1></body></html>")

	pdf1, err := ToPDF(ctx, "doc1.html", html1)
	if err != nil {
		t.Skipf("skipping live conversion test if soffice is not installed on host: %v", err)
		return
	}
	pdf2, err := ToPDF(ctx, "doc2.html", html2)
	if err != nil {
		t.Skipf("skipping live conversion test: %v", err)
		return
	}

	merged, err := MergePDFs([][]byte{pdf1, pdf2})
	if err != nil {
		t.Fatalf("MergePDFs failed: %v", err)
	}
	if len(merged) == 0 {
		t.Fatal("merged PDF is empty")
	}
}
