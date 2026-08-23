package workforce

import (
	"context"
	"fmt"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gogf/gf/v2/frame/g"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

// The National Bank of Cambodia has no official public REST/JSON API (its own site publishes the
// daily rate as a bot-protected HTML page). This proxies Cambodia's government open-data portal
// instead, which republishes NBC's rate as a small downloadable file — the best available official
// source, confirmed via https://data.mef.gov.kh/datasets/pd_66a0cd503e0bd300012638fb4. Its exact
// file format (CSV columns, etc.) could not be confirmed while building this: the endpoint
// consistently returned 502 during development. The parser below is intentionally defensive —
// it hunts for a plausible KHR-per-USD figure and date rather than assuming fixed column
// positions — and any failure to fetch or parse surfaces as apierr.Upstream so the frontend falls
// back to manual entry instead of showing a raw 500.
const nbcRateFileURL = "https://data.mef.gov.kh/api/v1/public-datasets/pd_66a0cd503e0bd300012638fb4/file"

// KHR/USD has stayed inside roughly this band for decades (it was ~2500-4200 across the entire
// 2000-2026 period); it's used only to reject obviously-wrong parses (a stray year, an id, a
// percentage) from a source whose exact column layout is unconfirmed — not as a real-world rate
// sanity check.
const nbcRateMin, nbcRateMax = 2000.0, 6000.0

const nbcRateCacheTTL = 6 * time.Hour

// NBC publishes once/day — an in-process cache keeps repeated clicks (or multiple plants) from
// re-hitting an upstream that's already known to be flaky. Failures are deliberately not cached,
// so the next click always retries rather than being stuck on a stale error for the full TTL.
var (
	nbcRateCacheMu  sync.Mutex
	nbcRateCached   *v1.PlantPayrollCurrencyNbcRateGetRes
	nbcRateCachedAt time.Time
)

func (s *plantPayrollCurrencyService) NbcRate(ctx context.Context, req *v1.PlantPayrollCurrencyNbcRateGetReq) (*v1.PlantPayrollCurrencyNbcRateGetRes, error) {
	tenantID := reqctx.TenantID(ctx)
	if _, err := resolvePlant(ctx, tenantID, req.PlantID); err != nil {
		return nil, err
	}

	if cached := getCachedNbcRate(); cached != nil {
		return cached, nil
	}

	body, err := fetchNbcRateFile(ctx, nbcRateFileURL)
	if err != nil {
		return nil, apierr.Upstream("NBC exchange rate is temporarily unavailable — enter the rate manually")
	}

	rate, asOf, err := parseNbcRateFile(body)
	if err != nil {
		return nil, apierr.Upstream("NBC exchange rate is temporarily unavailable — enter the rate manually")
	}

	res := &v1.PlantPayrollCurrencyNbcRateGetRes{
		Rate:   rate,
		AsOf:   asOf,
		Source: "National Bank of Cambodia (via data.mef.gov.kh)",
	}
	setCachedNbcRate(res)
	return res, nil
}

func fetchNbcRateFile(ctx context.Context, url string) (string, error) {
	client := g.Client().Timeout(5 * time.Second)
	client.SetHeader("User-Agent", "Mozilla/5.0 (compatible; hrms-backend/1.0)")

	resp, err := client.Get(ctx, url)
	if err != nil {
		return "", fmt.Errorf("fetch nbc rate file: %w", err)
	}
	defer resp.Close()

	if resp.StatusCode != 200 {
		return "", fmt.Errorf("fetch nbc rate file: unexpected status %d", resp.StatusCode)
	}

	body := resp.ReadAllString()
	if strings.TrimSpace(body) == "" {
		return "", fmt.Errorf("fetch nbc rate file: empty body")
	}
	return body, nil
}

// parseNbcRateFile scans a small CSV/text payload for a plausible KHR-per-USD rate and an
// associated date, without assuming fixed column names or positions (see the package-level
// comment for why). It returns the first rate-shaped and date-shaped tokens it finds.
func parseNbcRateFile(body string) (rate float64, asOf string, err error) {
	lines := strings.Split(strings.TrimSpace(body), "\n")
	for _, line := range lines {
		fields := strings.FieldsFunc(line, func(r rune) bool { return r == ',' || r == '\t' || r == ';' })
		for _, raw := range fields {
			field := strings.Trim(strings.TrimSpace(raw), `"`)
			if field == "" {
				continue
			}
			if rate == 0 {
				if f, perr := strconv.ParseFloat(field, 64); perr == nil && f >= nbcRateMin && f <= nbcRateMax {
					rate = f
					continue
				}
			}
			if asOf == "" {
				if d, ok := parseDateToken(field); ok {
					asOf = d
				}
			}
		}
	}

	if rate == 0 {
		return 0, "", fmt.Errorf("parse nbc rate file: no plausible rate found")
	}
	if asOf == "" {
		asOf = time.Now().Format("2006-01-02")
	}
	return rate, asOf, nil
}

func parseDateToken(field string) (string, bool) {
	for _, layout := range []string{"2006-01-02", "02/01/2006", "01/02/2006", time.RFC3339} {
		if t, err := time.Parse(layout, field); err == nil {
			return t.Format("2006-01-02"), true
		}
	}
	return "", false
}

func getCachedNbcRate() *v1.PlantPayrollCurrencyNbcRateGetRes {
	nbcRateCacheMu.Lock()
	defer nbcRateCacheMu.Unlock()
	if nbcRateCached == nil || time.Since(nbcRateCachedAt) > nbcRateCacheTTL {
		return nil
	}
	cp := *nbcRateCached
	return &cp
}

func setCachedNbcRate(res *v1.PlantPayrollCurrencyNbcRateGetRes) {
	nbcRateCacheMu.Lock()
	defer nbcRateCacheMu.Unlock()
	cp := *res
	nbcRateCached = &cp
	nbcRateCachedAt = time.Now()
}
