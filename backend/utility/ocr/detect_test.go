package ocr

import (
	"strings"
	"testing"
)

func TestDetect_MRZ_TD3(t *testing.T) {
	// Passport-style MRZ (TD3, 2×44). Line2: docno(9)+check(1)+natl(3)+dob(6)+check(1)+sex(1)+
	// expiry(6)+check(1) = 28, then 16 '<'. Doc no ABC123456, expiry 270315 → 2027-03-15.
	line1 := "P<KHMR" + strings.Repeat("<", 38) // 6 + 38 = 44
	line2 := "ABC1234567KHM9001011M2703155" + strings.Repeat("<", 16)
	if len(line1) != 44 || len(line2) != 44 {
		t.Fatalf("test fixture lines must be 44 chars: %d, %d", len(line1), len(line2))
	}
	text := "PASSPORT\n" + line1 + "\n" + line2
	d := Detect("PASSPORT", text)
	if d.DocNo != "ABC123456" {
		t.Fatalf("doc no: got %q want ABC123456", d.DocNo)
	}
	if d.ExpiryDate != "2027-03-15" {
		t.Fatalf("expiry: got %q want 2027-03-15", d.ExpiryDate)
	}
	if d.DocNoConf < 0.8 {
		t.Fatalf("doc no conf: got %v want >=0.8", d.DocNoConf)
	}
}

func TestDetect_LabelProximity(t *testing.T) {
	// No MRZ — labeled dates and a labeled doc number.
	text := "NATIONAL ID CARD\nNo. 0123456789\nDate of Issue 15/03/2020\nExpiry 14/03/2030"
	d := Detect("NATIONAL_ID", text)
	if d.DocNo != "0123456789" {
		t.Fatalf("doc no: got %q want 0123456789", d.DocNo)
	}
	if d.IssuedDate != "2020-03-15" {
		t.Fatalf("issued: got %q want 2020-03-15", d.IssuedDate)
	}
	if d.ExpiryDate != "2030-03-14" {
		t.Fatalf("expiry: got %q want 2030-03-14", d.ExpiryDate)
	}
	if d.IssuedDateConf < 0.7 {
		t.Fatalf("issued conf should be high (label match): got %v", d.IssuedDateConf)
	}
}

func TestDetect_LabelProximity_TitleCaseTextualMonth(t *testing.T) {
	// OCR commonly preserves the source's title case ("Mar", not "MAR") for textual months — the
	// regex must still catch it (was previously matched only against original-case text, which is
	// uppercase-only, silently dropping every title/lower-case textual-month date).
	text := "NATIONAL IDENTITY CARD\nID No: 123456789\nIssued Date: 15 Mar 2022\nExpiry Date: 15 Mar 2032"
	d := Detect("NATIONAL_ID", text)
	if d.IssuedDate != "2022-03-15" {
		t.Fatalf("issued: got %q want 2022-03-15", d.IssuedDate)
	}
	if d.ExpiryDate != "2032-03-15" {
		t.Fatalf("expiry: got %q want 2032-03-15", d.ExpiryDate)
	}
	if d.IssuedDateConf < 0.7 || d.ExpiryDateConf < 0.7 {
		t.Fatalf("confidence should be high (label match): issued=%v expiry=%v", d.IssuedDateConf, d.ExpiryDateConf)
	}
}

func TestDetect_DateNormalizationFormats(t *testing.T) {
	cases := map[string]string{
		"2021-01-02":  "2021-01-02",
		"02.01.2021":  "2021-01-02",
		"02-01-2021":  "2021-01-02",
		"02/01/21":    "2021-01-02", // 2-digit year, 20xx
		"02/01/85":    "1985-01-02", // 2-digit year, 19xx
		"15 Mar 2022": "2022-03-15", // textual month, title case
		"15MAR2032":   "2032-03-15", // textual month, no separators
	}
	for in, want := range cases {
		got, ok := normalizeDate(in)
		if !ok {
			t.Fatalf("normalizeDate(%q) ok=false", in)
		}
		if got != want {
			t.Fatalf("normalizeDate(%q) = %q want %q", in, got, want)
		}
	}
	if _, ok := normalizeDate("99/99/9999"); ok {
		t.Fatalf("normalizeDate should reject impossible date 99/99/9999")
	}
}

func TestDetect_EmptyText(t *testing.T) {
	d := Detect("NATIONAL_ID", "")
	if d != (Detection{}) {
		t.Fatalf("empty text should yield zero Detection, got %+v", d)
	}
}

func TestDetect_DriverLicense(t *testing.T) {
	text := "KINGDOM OF CAMBODIA\nDRIVER LICENSE\nLicense No: DL-88997766\nIssued Date: 10/05/2021\nExpires: 09/05/2031"
	d := Detect("DRIVER_LICENSE", text)
	if d.DocNo != "DL88997766" {
		t.Fatalf("doc no: got %q want DL88997766", d.DocNo)
	}
	if d.IssuedDate != "2021-05-10" {
		t.Fatalf("issued: got %q want 2021-05-10", d.IssuedDate)
	}
	if d.ExpiryDate != "2031-05-09" {
		t.Fatalf("expiry: got %q want 2031-05-09", d.ExpiryDate)
	}
}

func TestDetect_Visa(t *testing.T) {
	text := "KINGDOM OF CAMBODIA\nVISA\nVisa No: V-99887766\nDate of Issue: 01/01/2024\nValid Until: 31/12/2024"
	d := Detect("VISA", text)
	if d.DocNo != "V99887766" {
		t.Fatalf("doc no: got %q want V99887766", d.DocNo)
	}
	if d.IssuedDate != "2024-01-01" {
		t.Fatalf("issued: got %q want 2024-01-01", d.IssuedDate)
	}
	if d.ExpiryDate != "2024-12-31" {
		t.Fatalf("expiry: got %q want 2024-12-31", d.ExpiryDate)
	}
}

func TestSupportedDocTypes(t *testing.T) {
	s := SupportedDocTypes()
	if !s["NATIONAL_ID"] || !s["ID_PROOF"] || !s["DRIVER_LICENSE"] || !s["PASSPORT"] || !s["VISA"] {
		t.Fatalf("expected all ID types in supported set, got %v", s)
	}
	// Mutating the returned map must not affect the package var.
	s["BANK_PROOF"] = true
	if supportedDocTypes["BANK_PROOF"] {
		t.Fatalf("SupportedDocTypes() returned map aliased the package var")
	}
}

