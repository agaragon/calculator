package main

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func serve(t *testing.T, h http.Handler, method, path, body string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func TestNewHandlerWithoutStaticDirServesOnlyTheAPI(t *testing.T) {
	h := newHandler("")

	if rec := serve(t, h, http.MethodPost, "/evaluate", `{"expression":"1+1"}`); rec.Code != http.StatusOK {
		t.Errorf("POST /evaluate: got %d, want 200", rec.Code)
	}
	if rec := serve(t, h, http.MethodGet, "/", ""); rec.Code != http.StatusNotFound {
		t.Errorf("GET /: got %d, want 404", rec.Code)
	}
}

func TestNewHandlerWithStaticDirServesTheFrontendAndTheAPI(t *testing.T) {
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "index.html"), []byte("<h1>calculator</h1>"), 0o644); err != nil {
		t.Fatal(err)
	}
	h := newHandler(dir)

	rec := serve(t, h, http.MethodGet, "/", "")
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), "calculator") {
		t.Errorf("GET /: got %d %q, want index.html", rec.Code, rec.Body.String())
	}

	rec = serve(t, h, http.MethodPost, "/evaluate", `{"expression":"4200 ÷ 12 + √144"}`)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"result":362`) {
		t.Errorf("POST /evaluate: got %d %q, want result 362", rec.Code, rec.Body.String())
	}

	if rec := serve(t, h, http.MethodGet, "/evaluate", ""); rec.Code != http.StatusMethodNotAllowed {
		t.Errorf("GET /evaluate: got %d, want 405 from the API, not a file lookup", rec.Code)
	}
}
