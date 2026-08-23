// Package mailmerge fills {{token}} placeholders into the document body of a .odt/.docx file —
// both formats are a ZIP archive with the visible text in one XML member (content.xml /
// word/document.xml) — so a Document Template author writes e.g. "{{employee_name}}" directly into
// the contract text in LibreOffice/Word, and Contract History's Print action (ContractPrintReq)
// fills it in with that employee's real data before converting to PDF (utility/pdfconvert).
//
// Known limitation: this is a plain substring replace over the raw XML, not a text-run-aware
// merge. A rich text editor can split one typed string across multiple XML text runs with
// different formatting boundaries (e.g. autocorrect capitalizing mid-token), which would make the
// literal "{{token}}" substring not appear contiguously in the XML and so not match. Type each
// token in a single unformatted run (no autocorrect/spell-check reformatting mid-token) when
// authoring a template. Legacy .doc (binary OLE, not a ZIP) can't be merged into at all — see Merge's
// ok=false return.
package mailmerge

import (
	"archive/zip"
	"bytes"
	"fmt"
	"io"
	"path/filepath"
	"strings"
)

// contentXMLPaths names the zip member holding the visible document text for each mergeable
// format.
var contentXMLPaths = map[string]string{
	".odt":  "content.xml",
	".docx": "word/document.xml",
}

// Merge replaces every "{{token}}" occurrence in filename's document-body XML with fields[token],
// leaving unrecognized tokens untouched. Returns ok=false with content returned unchanged for a
// format Merge can't merge into (.doc, or any other extension) — the caller should fall back to
// converting the original content as-is.
func Merge(filename string, content []byte, fields map[string]string) (merged []byte, ok bool, err error) {
	ext := strings.ToLower(filepath.Ext(filename))
	xmlPath, supported := contentXMLPaths[ext]
	if !supported {
		return content, false, nil
	}

	zr, err := zip.NewReader(bytes.NewReader(content), int64(len(content)))
	if err != nil {
		return nil, false, fmt.Errorf("mailmerge: open %s as zip: %w", ext, err)
	}

	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	foundTarget := false
	for _, f := range zr.File {
		if f.Name != xmlPath {
			// Copy every untouched member's compressed bytes and header through unmodified
			// (CreateRaw, not Open+Write) — ODF/OOXML's own "mimetype" member specifically must
			// stay a single self-contained local file header with no trailing data descriptor for
			// readers that sniff it directly; recompressing via CreateHeader+Write always
			// streams (a data descriptor after the content, sizes zeroed in the local header),
			// which LibreOffice silently refuses to open at all — not just that one member,
			// observed as "source file could not be loaded" on every re-zipped .odt.
			w, err := zw.CreateRaw(&f.FileHeader)
			if err != nil {
				return nil, false, fmt.Errorf("mailmerge: write %s: %w", f.Name, err)
			}
			rc, err := f.OpenRaw()
			if err != nil {
				return nil, false, fmt.Errorf("mailmerge: read %s: %w", f.Name, err)
			}
			if _, err := io.Copy(w, rc); err != nil {
				return nil, false, fmt.Errorf("mailmerge: copy %s: %w", f.Name, err)
			}
			continue
		}

		foundTarget = true
		rc, err := f.Open()
		if err != nil {
			return nil, false, fmt.Errorf("mailmerge: read %s: %w", f.Name, err)
		}
		data, err := io.ReadAll(rc)
		rc.Close()
		if err != nil {
			return nil, false, fmt.Errorf("mailmerge: read %s: %w", f.Name, err)
		}
		merged := substitute(string(data), fields)

		w, err := zw.CreateHeader(&zip.FileHeader{Name: f.Name, Method: zip.Deflate})
		if err != nil {
			return nil, false, fmt.Errorf("mailmerge: write %s: %w", f.Name, err)
		}
		if _, err := w.Write([]byte(merged)); err != nil {
			return nil, false, fmt.Errorf("mailmerge: write %s: %w", f.Name, err)
		}
	}
	if err := zw.Close(); err != nil {
		return nil, false, fmt.Errorf("mailmerge: finalize zip: %w", err)
	}
	if !foundTarget {
		// Malformed/unexpected archive layout (missing content.xml / word/document.xml) — treat
		// like an unsupported format rather than silently returning a body-less document.
		return content, false, nil
	}
	return buf.Bytes(), true, nil
}

func substitute(xml string, fields map[string]string) string {
	for token, value := range fields {
		xml = strings.ReplaceAll(xml, "{{"+token+"}}", escapeXML(value))
	}
	return xml
}

func escapeXML(s string) string {
	replacer := strings.NewReplacer(
		"&", "&amp;",
		"<", "&lt;",
		">", "&gt;",
	)
	return replacer.Replace(s)
}
