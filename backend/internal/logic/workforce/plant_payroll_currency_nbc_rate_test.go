package workforce

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestParseNbcRateFile_PlausibleCsv(t *testing.T) {
	body := "date,currency,rate\n2026-08-16,USD,4085.50\n"
	rate, asOf, err := parseNbcRateFile(body)
	if err != nil {
		t.Fatalf("parseNbcRateFile: %v", err)
	}
	if rate != 4085.50 {
		t.Fatalf("rate = %v, want 4085.50", rate)
	}
	if asOf != "2026-08-16" {
		t.Fatalf("asOf = %q, want 2026-08-16", asOf)
	}
}

func TestParseNbcRateFile_NoPlausibleRate(t *testing.T) {
	// Values present but outside the plausible KHR/USD band (nbcRateMin..nbcRateMax) — an id and a
	// percentage, not a rate — must not be mistaken for one.
	body := "id,pct\n123,45\n"
	if _, _, err := parseNbcRateFile(body); err == nil {
		t.Fatal("expected error: no field in range should not parse as a rate")
	}
}

func TestParseNbcRateFile_EmptyBody(t *testing.T) {
	if _, _, err := parseNbcRateFile(""); err == nil {
		t.Fatal("expected error for empty body")
	}
}

func TestParseNbcRateFile_MissingDateFallsBackToToday(t *testing.T) {
	rate, asOf, err := parseNbcRateFile("USD,4100.00\n")
	if err != nil {
		t.Fatalf("parseNbcRateFile: %v", err)
	}
	if rate != 4100.00 {
		t.Fatalf("rate = %v, want 4100.00", rate)
	}
	if asOf == "" {
		t.Fatal("asOf should fall back to today, not be empty")
	}
}

// This is the path CI actually exercises for NbcRate as a whole: no real network access to
// data.mef.gov.kh, so every fetch hits this same upstream-unreachable branch. Asserting it returns
// a clean error rather than panicking/hanging is what "guaranteed to run in CI" buys here.
func TestFetchNbcRateFile_UpstreamUnavailable(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusBadGateway)
	}))
	defer srv.Close()

	if _, err := fetchNbcRateFile(context.Background(), srv.URL); err == nil {
		t.Fatal("expected error for a 502 upstream response")
	}
}

func TestFetchNbcRateFile_UnreachableHost(t *testing.T) {
	if _, err := fetchNbcRateFile(context.Background(), "http://127.0.0.1:1"); err == nil {
		t.Fatal("expected error for an unreachable host")
	}
}

func TestFetchNbcRateFile_Success(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte("date,rate\n2026-08-16,4085.50\n"))
	}))
	defer srv.Close()

	body, err := fetchNbcRateFile(context.Background(), srv.URL)
	if err != nil {
		t.Fatalf("fetchNbcRateFile: %v", err)
	}
	rate, _, err := parseNbcRateFile(body)
	if err != nil {
		t.Fatalf("parseNbcRateFile: %v", err)
	}
	if rate != 4085.50 {
		t.Fatalf("rate = %v, want 4085.50", rate)
	}
}
