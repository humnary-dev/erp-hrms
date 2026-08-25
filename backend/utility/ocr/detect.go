package ocr

import (
	"regexp"
	"strings"
	"unicode"
)

// Detection is the output of field extraction over OCR'd text. Each confidence is 0..1; 0 means the
// field was not found at all. The service layer forwards these to the frontend so each field can be
// shown as a high-confidence prefill, a low-confidence guess to double-check, or a not-detected
// blank the uploader must fill in.
type Detection struct {
	DocNo          string
	IssuedDate     string
	ExpiryDate     string
	DocNoConf      float32
	IssuedDateConf float32
	ExpiryDateConf float32
}

// supportedDocTypes is the set of doc_type values that carry a standard document number and date
// fields worth OCR-ing. Bank-proof letters, education certificates, medical clearances, etc. have
// no meaningful "document number", so the service layer skips Tesseract entirely for anything
// outside this set — no point spending a subprocess round-trip on a doc that can't yield the fields.
var supportedDocTypes = map[string]bool{
	"NATIONAL_ID":    true,
	"ID_PROOF":       true,
	"PASSPORT":       true,
	"DRIVER_LICENSE": true,
	"VISA":           true,
	"WORK_PERMIT":    true,
	"NSSF_CARD":      true,
}

// SupportedDocTypes returns a copy of the in-scope set so callers can't mutate the package var.
func SupportedDocTypes() map[string]bool {
	out := make(map[string]bool, len(supportedDocTypes))
	for k, v := range supportedDocTypes {
		out[k] = v
	}
	return out
}

// dateHit is a normalized date token plus its byte offset in the source text, used by the
// label-proximity strategy to decide which date belongs to which field.
type dateHit struct {
	value  string
	offset int
}

// Detect runs heuristic field extraction over OCR text. It is deliberately conservative: it would
// rather return a low-confidence/empty field than fabricate a value, because the uploader must
// confirm every field anyway and a wrong prefill is worse than a blank one.
//
// Two strategies, in priority order:
//  1. MRZ parse — if the text contains a machine-readable zone (passport/ID TD1 or TD3 format, with
//     `<` fillers), the doc number and dates are structured and read by position, high confidence.
//  2. Label-proximity regex — otherwise, find date/number tokens and assign them to fields by
//     nearby labels ("EXPIRY", "ISSUE", "NO", …). Label match = high confidence; token found but no
//     label = low-confidence best guess (earliest date ⇒ issued, latest ⇒ expiry).
func Detect(docType, ocrText string) Detection {
	det := Detection{}
	if strings.TrimSpace(ocrText) == "" {
		return det
	}

	// MRZ parsing needs the original line structure, so run it on the raw text before
	// normalizeWhitespace collapses newlines into spaces.
	if mrz, ok := parseMRZ(ocrText); ok {
		// MRZ is structured data — trust it highly. TD1/TD3 both surface doc no, and dates as YYMMDD.
		if mrz.docNo != "" {
			det.DocNo = mrz.docNo
			det.DocNoConf = 0.9
		}
		if mrz.issued != "" {
			det.IssuedDate = mrz.issued
			det.IssuedDateConf = 0.9
		}
		if mrz.expiry != "" {
			det.ExpiryDate = mrz.expiry
			det.ExpiryDateConf = 0.9
		}
		return det
	}

	// --- Label-proximity strategy (on whitespace-normalized text so spans are stable) ---
	text := normalizeWhitespace(ocrText)
	upper := strings.ToUpper(text)

	// Dates: capture every date token with its byte offset, normalized to YYYY-MM-DD. Matched
	// against upper (not text) because dateRegex's textual-month alternatives are uppercase-only
	// (JAN|FEB|...) — OCR output is often title-case ("15 Mar 2022"), which text alone would miss.
	var dates []dateHit
	for _, m := range dateRegex.FindAllStringIndex(upper, -1) {
		span := text[m[0]:m[1]]
		if norm, ok := normalizeDate(span); ok {
			dates = append(dates, dateHit{value: norm, offset: m[0]})
		}
	}

	// Assign dates to issued/expiry by label proximity: look for a label keyword within a small
	// window after (or just before) the date. The nearest labeled date wins each field.
	issued, issuedConf := findLabeledDate(text, dates, issuedDateLabels)
	expiry, expiryConf := findLabeledDate(text, dates, expiryDateLabels)
	// Fall back to a best-guess assignment by chronology only if labels didn't resolve both.
	if issued == "" || expiry == "" {
		unassigned := remainingDates(dates, issued, expiry)
		if len(unassigned) > 0 {
			// earliest remaining ⇒ issued, latest ⇒ expiry (an ID is issued before it expires).
			earliest, latest := unassigned[0].value, unassigned[len(unassigned)-1].value
			if issued == "" {
				issued = earliest
				if issuedConf == 0 {
					issuedConf = 0.4
				}
			}
			if expiry == "" && latest != issued {
				expiry = latest
				if expiryConf == 0 {
					expiryConf = 0.4
				}
			}
		}
	}
	det.IssuedDate, det.IssuedDateConf = issued, issuedConf
	det.ExpiryDate, det.ExpiryDateConf = expiry, expiryConf

	// Document number: a long alphanumeric run near a "number" label, or the longest such run as a
	// low-confidence fallback. National ID numbers are often 8–12 digits; passport/doc numbers are
	// 6–9 alphanumerics. We look for 6–25-char runs and prefer one near a label.
	docNo, docNoConf := findDocNumber(upper, text)
	det.DocNo, det.DocNoConf = docNo, docNoConf

	return det
}

var (
	issuedDateLabels = []string{"ISSUE", "ISSUED", "ISSUE DATE", "DATE OF ISSUE", "DATE ISSUED"}
	expiryDateLabels = []string{"EXPIR", "EXPIRY", "EXPIRES", "EXP DATE", "EXP", "VALID UNTIL", "UNTIL", "VALID THRU", "VALID THROUGH"}

	// dateRegex matches the common ID-document date formats. Order of alternation matters: the
	// YYYY-MM-DD branch is matched first so a 2025-01-02 isn't misread as DD/MM/YYYY.
	dateRegex = regexp.MustCompile(`\b(?:\d{4}-\d{2}-\d{2}|\d{2}[/.\-]\d{2}[/.\-]\d{2,4}|\d{1,2}\s?(?:JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Z]*\s?\d{2,4})\b`)

	// docNoRegex matches candidate document-number runs: 7–26 chars of letters/digits with optional
	// internal dashes (ID/passport numbers are compact tokens without internal spaces — allowing
	// spaces would let the regex bridge across label words into one giant span like "0123456789 DATE
	// OF ISSUE 15", swallowing the real number). Dates and label words are filtered out separately
	// in findDocNumber.
	docNoRegex = regexp.MustCompile(`[A-Z0-9][A-Z0-9\-]{5,24}[A-Z0-9]`)

	// numberLabels — a doc-number candidate within ~24 chars of one of these is high-confidence.
	numberLabels = []string{
		"NO", "NO.", "NUMBER", "ID NO", "ID NUMBER", "DOCUMENT NO", "DOCUMENT NUMBER",
		"CARD NO", "PASSPORT NO", "NATIONAL ID", "IDENTITY", "REGISTRATION",
		"DRIVER LICENSE", "DRIVING LICENCE", "LICENSE NO", "LICENCE NO", "VISA NO", "VISA",
	}

	// textualMonthRegex parses the "D MON YYYY" shape normalizeDate receives once dateRegex has
	// already matched it (case-normalized to upper by the caller).
	textualMonthRegex = regexp.MustCompile(`^(\d{1,2})\s?([A-Z]{3})[A-Z]*\s?(\d{2,4})$`)

	monthNumber = map[string]string{
		"JAN": "01", "FEB": "02", "MAR": "03", "APR": "04", "MAY": "05", "JUN": "06",
		"JUL": "07", "AUG": "08", "SEP": "09", "OCT": "10", "NOV": "11", "DEC": "12",
	}
)

// normalizeWhitespace collapses runs of whitespace (incl. newlines from OCR) to single spaces so
// label proximity and regex spans are stable regardless of line-break noise.
func normalizeWhitespace(s string) string {
	var b strings.Builder
	prevSpace := false
	for _, r := range s {
		if unicode.IsSpace(r) {
			if !prevSpace {
				b.WriteByte(' ')
				prevSpace = true
			}
			continue
		}
		prevSpace = false
		b.WriteRune(r)
	}
	return strings.TrimSpace(b.String())
}

// normalizeDate parses one of the matched date tokens into YYYY-MM-DD. Returns ok=false for anything
// that looks like a date syntactically but isn't a real calendar date (month >12, day >31) — those
// are usually OCR noise, not dates.
func normalizeDate(token string) (string, bool) {
	t := strings.ToUpper(strings.TrimSpace(token))

	// YYYY-MM-DD
	if ymd := regexp.MustCompile(`^(\d{4})-(\d{2})-(\d{2})$`).FindStringSubmatch(t); ymd != nil {
		if validYmd(ymd[1], ymd[2], ymd[3]) {
			return ymd[1] + "-" + ymd[2] + "-" + ymd[3], true
		}
		return "", false
	}

	// DD/MM/YYYY or DD.MM.YYYY or DD-MM-YYYY (4-digit year)
	if dmy4 := regexp.MustCompile(`^(\d{2})[/.\-](\d{2})[/.\-](\d{4})$`).FindStringSubmatch(t); dmy4 != nil {
		if validYmd(dmy4[3], dmy4[2], dmy4[1]) {
			return dmy4[3] + "-" + dmy4[2] + "-" + dmy4[1], true
		}
		return "", false
	}

	// DD/MM/YY (2-digit year) — assume 20xx for years < 50, 19xx otherwise (ID documents in this
	// system are post-2000 issuances; expiry is future).
	if dmy2 := regexp.MustCompile(`^(\d{2})[/.\-](\d{2})[/.\-](\d{2})$`).FindStringSubmatch(t); dmy2 != nil {
		yy := dmy2[3]
		year := "20" + yy
		if yy[0] == '0' && yy[1] <= '5' {
			year = "20" + yy
		} else if yy >= "60" {
			year = "19" + yy
		}
		if validYmd(year, dmy2[2], dmy2[1]) {
			return year + "-" + dmy2[2] + "-" + dmy2[1], true
		}
		return "", false
	}

	// D MON YYYY / DD MON YY — textual month (e.g. "15 MAR 2022"). dateRegex matches this shape but
	// doesn't itself parse it; this branch turns the matched month abbreviation + day/year into
	// YYYY-MM-DD the same way the numeric branches above do.
	if mon := textualMonthRegex.FindStringSubmatch(t); mon != nil {
		mm, ok := monthNumber[mon[2]]
		if !ok {
			return "", false
		}
		day := mon[1]
		if len(day) == 1 {
			day = "0" + day
		}
		year := mon[3]
		if len(year) == 2 {
			if year >= "60" {
				year = "19" + year
			} else {
				year = "20" + year
			}
		}
		if validYmd(year, mm, day) {
			return year + "-" + mm + "-" + day, true
		}
		return "", false
	}

	return "", false
}

func validYmd(y, m, d string) bool {
	if len(y) != 4 || len(m) != 2 || len(d) != 2 {
		return false
	}
	mi, di := atoi(m), atoi(d)
	return mi >= 1 && mi <= 12 && di >= 1 && di <= 31
}

func atoi(s string) int {
	n := 0
	for _, r := range s {
		if r < '0' || r > '9' {
			return -1
		}
		n = n*10 + int(r-'0')
	}
	return n
}

// findLabeledDate returns the date token nearest to one of the labels (high confidence, 0.8), or
// "" / 0 if no label sits near any date. A date is matched to a label by proximity: a date just
// AFTER the label ("Expiry 14/03/2030") is the strongest signal and preferred; a date a few chars
// BEFORE the label ("14/03/2030 Expiry") is accepted with a penalty so it only wins when no date
// follows. Picking the nearest date (rather than the first in scan order) avoids grabbing an
// adjacent field's date when the label's own date is a few chars further on.
func findLabeledDate(text string, dates []dateHit, labels []string) (string, float32) {
	upper := strings.ToUpper(text)
	for _, label := range labels {
		idx := strings.Index(upper, label)
		for idx >= 0 {
			if hit := nearestDate(dates, idx, len(label)); hit != "" {
				return hit, 0.8
			}
			next := strings.Index(upper[idx+len(label):], label)
			if next < 0 {
				break
			}
			idx = idx + len(label) + next
		}
	}
	return "", 0
}

// nearestDate picks the date closest to a label occurrence. Dates after the label (within
// afterWindow) are preferred; dates before the label (within beforeWindow) are penalized so they
// only win when nothing follows. Returns "" if no date is in either window.
func nearestDate(dates []dateHit, labelIdx, labelLen int) string {
	const afterWindow, beforeWindow = 40, 8
	labelEnd := labelIdx + labelLen
	var best string
	bestDist := -1
	for _, dt := range dates {
		var dist int
		switch {
		case dt.offset >= labelEnd && dt.offset <= labelEnd+afterWindow:
			dist = dt.offset - labelEnd // after label — preferred
		case dt.offset >= labelIdx-beforeWindow && dt.offset < labelIdx:
			dist = labelIdx - dt.offset + 100 // before label — penalty so an after-date wins
		default:
			continue
		}
		if bestDist < 0 || dist < bestDist {
			bestDist = dist
			best = dt.value
		}
	}
	return best
}

// remainingDates returns dates whose value isn't already assigned to a or b, in original order
// (which is left-to-right / chronological-ish in OCR output).
func remainingDates(dates []dateHit, a, b string) []dateHit {
	var out []dateHit
	for _, dt := range dates {
		if dt.value == a || dt.value == b {
			continue
		}
		out = append(out, dt)
	}
	return out
}

// stopWords are label/heading words that the doc-number regex can mistake for a number because they
// form long alphanumeric runs ("NATIONAL ID CARD NO", "DATE OF ISSUE 15"). A real document number is
// almost always digits-dominant and free of these words, so any candidate containing one is rejected.
var stopWords = []string{
	"DATE", "ISSUE", "ISSUED", "EXPIR", "EXPIRY", "EXPIRE", "VALID", "UNTIL", "THRU",
	"NATIONAL", "IDENTITY", "ID CARD", "CARD", "PASSPORT", "CAMBODIA", "KINGDOM", "REPUBLIC",
	"DOCUMENT", "NUMBER", "BIRTH", "SEX", "MALE", "FEMALE", "NAME", "SURNAME", "GIVEN",
}

// findDocNumber picks a document-number candidate. High confidence (0.8) if a candidate sits within
// ~24 chars of a number label; otherwise the longest valid candidate as low confidence (0.4). A
// candidate is valid only if it contains a digit, isn't itself a date, and contains no stop-word —
// those three filters remove the label/heading noise ("NATIONAL ID CARD NO", "DATE OF ISSUE 15")
// the greedy regex would otherwise grab.
func findDocNumber(upper, text string) (string, float32) {
	var labeled, fallback string
	fallbackLen := 0

	candidates := docNoRegex.FindAllStringIndex(upper, -1)
	for _, m := range candidates {
		span := strings.TrimSpace(upper[m[0]:m[1]])
		compact := strings.ReplaceAll(span, " ", "")
		compact = strings.ReplaceAll(compact, "-", "")
		if compact == "" || len(compact) < 6 {
			continue
		}
		// Skip tokens that are actually dates.
		if _, ok := normalizeDate(text[m[0]:m[1]]); ok {
			continue
		}
		// A document number virtually always contains a digit; all-letter runs are label words.
		if !containsDigit(compact) {
			continue
		}
		// Reject label/heading phrases that happen to contain a digit (e.g. "DATE OF ISSUE 15").
		if containsStopWord(span) {
			continue
		}

		// Labeled proximity check.
		nearLabel := false
		for _, label := range numberLabels {
			if labelNear(upper, m[0], m[1], label, 24) {
				nearLabel = true
				break
			}
		}
		if nearLabel && labeled == "" {
			labeled = compact
		}
		if len(compact) > fallbackLen {
			fallback = compact
			fallbackLen = len(compact)
		}
	}

	if labeled != "" {
		return labeled, 0.8
	}
	if fallback != "" {
		return fallback, 0.4
	}
	return "", 0
}

func containsDigit(s string) bool {
	for _, r := range s {
		if r >= '0' && r <= '9' {
			return true
		}
	}
	return false
}

func containsStopWord(s string) bool {
	for _, w := range stopWords {
		if strings.Contains(s, w) {
			return true
		}
	}
	return false
}

// labelNear reports whether label occurs within window chars before start or after end of the span.
func labelNear(upper string, start, end int, label string, window int) bool {
	from := start - window
	if from < 0 {
		from = 0
	}
	to := end + window
	if to > len(upper) {
		to = len(upper)
	}
	return strings.Contains(upper[from:to], label)
}

// --- MRZ ---

type mrzFields struct {
	docNo  string
	issued string
	expiry string
}

// parseMRZ looks for a machine-readable zone and extracts doc no / dates from it. Supports:
//   - TD3 (passport, 2 lines of 44 chars): line1 = P<ISSCOUNTRY<SURNAME<<GIVEN<<<<…, line2 starts
//     with doc no (9 chars) + check digit + nationality + DOB(YYMMDD)+check+sex+expiry(YYMMDD)+check…
//   - TD1 (ID card, 3 lines of 30 chars): line1 starts I<ISSCOUNTRY+docno(9)+check, line3 has
//     DOB+check+sex+expiry+check at positions 0–6 / 8–14 / 14–20.
//
// Returns ok=false if no MRZ-shaped line is present. This is a lightweight parser — it does not
// validate check digits (Tesseract OCR errors often break check digits anyway, and the uploader
// confirms the value); it only pulls the structured fields out by position.
func parseMRZ(text string) (mrzFields, bool) {
	lines := strings.Split(text, "\n")
	var mrz []string
	for _, l := range lines {
		l = strings.TrimSpace(l)
		// MRZ lines are uppercase ASCII letters, digits, and '<'. Require a min length and a '<'.
		if len(l) >= 28 && isMRZLine(l) {
			mrz = append(mrz, l)
		}
	}
	if len(mrz) < 2 {
		return mrzFields{}, false
	}

	var f mrzFields
	// TD3: 2 lines × 44.
	if len(mrz) >= 2 && len(mrz[0]) == 44 && len(mrz[1]) == 44 && strings.HasPrefix(mrz[0], "P") {
		line2 := mrz[1]
		f.docNo = mrzClean(line2[0:9])
		if exp := line2[21:27]; isDigits(exp) {
			f.expiry = yymmdd(exp)
		}
		// TD3 has no issued date field; some issuers put an optional one at 28–34 but it's not
		// standard, so we leave issued empty and let the label strategy or uploader fill it.
		return f, true
	}

	// TD1: 3 lines × 30. Line2 holds optional data; line3 holds DOB/sex/expiry.
	if len(mrz) >= 3 && len(mrz[0]) == 30 && len(mrz[2]) == 30 {
		line1, line3 := mrz[0], mrz[2]
		// Document number in TD1 line1 may be longer than 9 via a filler/overflow pattern; the
		// common case is positions 5–14 (after "I<CCC").
		f.docNo = mrzClean(line1[5:14])
		if exp := line3[8:14]; isDigits(exp) {
			f.expiry = yymmdd(exp)
		}
		return f, true
	}

	// Fallback: 2 MRZ-shaped lines we couldn't classify — still try the passport-style line2.
	if len(mrz) >= 2 {
		line2 := mrz[1]
		if len(line2) >= 27 {
			f.docNo = mrzClean(line2[0:9])
			if exp := line2[21:27]; isDigits(exp) {
				f.expiry = yymmdd(exp)
			}
			return f, true
		}
	}
	return mrzFields{}, false
}

func isMRZLine(l string) bool {
	if !strings.Contains(l, "<") {
		return false
	}
	for _, r := range l {
		if !(r == '<' || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9')) {
			return false
		}
	}
	return true
}

func mrzClean(s string) string {
	return strings.ReplaceAll(strings.TrimSpace(s), "<", "")
}

func isDigits(s string) bool {
	for _, r := range s {
		if r < '0' || r > '9' {
			return false
		}
	}
	return len(s) > 0
}

// yymmdd converts a YYMMDD MRZ date to YYYY-MM-DD using the same 20xx/19xx pivot as normalizeDate.
func yymmdd(s string) string {
	if len(s) != 6 || !isDigits(s) {
		return ""
	}
	yy := s[0:2]
	year := "20" + yy
	if yy >= "60" {
		year = "19" + yy
	}
	return year + "-" + s[2:4] + "-" + s[4:6]
}
