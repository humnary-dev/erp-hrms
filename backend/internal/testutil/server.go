package testutil

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"testing"

	"github.com/factoryhrms/hrms-backend/internal/cmd"
)

var serverBaseURL string

// StartServer builds and starts the real HTTP server (internal/cmd.BuildServer — the exact route
// wiring internal/cmd.Main uses) bound to an ephemeral port (server.address is ":0" from Setup's
// APP_PORT=0), and returns its base URL. Safe to call from multiple tests: only the first actually
// starts a listener, guarded by the same testutil.Setup call every caller already makes first.
func StartServer(tb testing.TB, ctx context.Context) string {
	tb.Helper()
	if serverBaseURL != "" {
		return serverBaseURL
	}
	s := cmd.BuildServer()
	s.SetDumpRouterMap(false)
	if err := s.Start(); err != nil {
		tb.Fatalf("testutil: start server: %v", err)
	}
	serverBaseURL = fmt.Sprintf("http://127.0.0.1:%d", s.GetListenedPort())
	return serverBaseURL
}

// Envelope is internal/apierr's response shape: {"code": int, "message": string, "data": ...}. The
// HTTP status is always 200 even on error (apierr.go's own doc comment) — callers assert on Code,
// not on the transport-level status.
type Envelope struct {
	Code    int             `json:"code"`
	Message string          `json:"message"`
	Data    json.RawMessage `json:"data"`
}

// TryRequest is Request's non-fataling core: no testing.TB, returns an error instead of calling
// Fatalf. Go's testing package requires FailNow (which t.Fatalf calls) to run only on the test's
// own goroutine, never from a spawned one — so any load/race test that fires requests from multiple
// goroutines concurrently must use this instead of Request directly, checking errors back on the
// main goroutine after the fan-out.
func TryRequest(method, path, token string, body any) (Envelope, error) {
	var reader io.Reader
	if body != nil {
		b, err := json.Marshal(body)
		if err != nil {
			return Envelope{}, fmt.Errorf("marshal request body: %w", err)
		}
		reader = bytes.NewReader(b)
	}

	req, err := http.NewRequest(method, serverBaseURL+path, reader)
	if err != nil {
		return Envelope{}, fmt.Errorf("build request: %w", err)
	}
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return Envelope{}, fmt.Errorf("do request %s %s: %w", method, path, err)
	}
	defer resp.Body.Close()

	raw, err := io.ReadAll(resp.Body)
	if err != nil {
		return Envelope{}, fmt.Errorf("read response body: %w", err)
	}

	var env Envelope
	if err := json.Unmarshal(raw, &env); err != nil {
		return Envelope{}, fmt.Errorf("decode envelope for %s %s (status %d, body %q): %w", method, path, resp.StatusCode, raw, err)
	}
	return env, nil
}

// Request performs one API call against the running test server and decodes the {code,message,data}
// envelope, failing the test immediately on any transport/decode error. token may be empty for an
// unauthenticated-request test. body, if non-nil, is marshaled as the JSON request body. Only safe
// to call from the test's own goroutine — see TryRequest for the concurrent case.
func Request(tb testing.TB, method, path, token string, body any) Envelope {
	tb.Helper()
	env, err := TryRequest(method, path, token, body)
	if err != nil {
		tb.Fatalf("testutil: %v", err)
	}
	return env
}

// DecodeData unmarshals Envelope.Data into v, failing the test on error. Only safe to call from the
// test's own goroutine — use json.Unmarshal(env.Data, v) directly if decoding from a spawned one.
func DecodeData(tb testing.TB, env Envelope, v any) {
	tb.Helper()
	if err := json.Unmarshal(env.Data, v); err != nil {
		tb.Fatalf("testutil: decode envelope data %s: %v", env.Data, err)
	}
}

// RequestMultipart performs a multipart/form-data POST — every upload endpoint (document, bank
// scan, disciplinary scan) uses a `mime:"multipart/form-data"` g.Meta request, which testutil.Request
// can't build. fields are plain form values; fileFieldName/fileName/fileContent describe the single
// file part every one of this module's upload endpoints expects.
func RequestMultipart(tb testing.TB, path, token string, fields map[string]string, fileFieldName, fileName string, fileContent []byte) Envelope {
	tb.Helper()
	buf := &bytes.Buffer{}
	w := multipart.NewWriter(buf)
	for k, v := range fields {
		if err := w.WriteField(k, v); err != nil {
			tb.Fatalf("testutil: write form field %s: %v", k, err)
		}
	}
	fw, err := w.CreateFormFile(fileFieldName, fileName)
	if err != nil {
		tb.Fatalf("testutil: create form file: %v", err)
	}
	if _, err := fw.Write(fileContent); err != nil {
		tb.Fatalf("testutil: write file content: %v", err)
	}
	if err := w.Close(); err != nil {
		tb.Fatalf("testutil: close multipart writer: %v", err)
	}

	req, err := http.NewRequest(http.MethodPost, serverBaseURL+path, buf)
	if err != nil {
		tb.Fatalf("testutil: build multipart request: %v", err)
	}
	req.Header.Set("Content-Type", w.FormDataContentType())
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		tb.Fatalf("testutil: do multipart request %s: %v", path, err)
	}
	defer resp.Body.Close()

	raw, err := io.ReadAll(resp.Body)
	if err != nil {
		tb.Fatalf("testutil: read multipart response body: %v", err)
	}
	var env Envelope
	if err := json.Unmarshal(raw, &env); err != nil {
		tb.Fatalf("testutil: decode envelope for multipart %s (status %d, body %q): %v", path, resp.StatusCode, raw, err)
	}
	return env
}
