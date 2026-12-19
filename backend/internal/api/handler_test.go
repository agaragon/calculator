package api

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"sezzle-calculator/backend/internal/expression"
)

var realEvaluator = EvaluatorFunc(expression.Evaluate)

func do(t *testing.T, h http.Handler, method, body string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, "/evaluate", strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func TestEvaluateSuccess(t *testing.T) {
	h := NewHandler(realEvaluator)

	tests := []struct {
		body string
		want float64
	}{
		{`{"expression":"4200 ÷ 12 + √144"}`, 362},
		{`{"expression":"(2+3)*4"}`, 20},
		{`{"expression":"50%"}`, 0.5},
	}
	for _, tt := range tests {
		t.Run(tt.body, func(t *testing.T) {
			rec := do(t, h, http.MethodPost, tt.body)

			if rec.Code != http.StatusOK {
				t.Fatalf("status = %d, want 200; body: %s", rec.Code, rec.Body)
			}
			if ct := rec.Header().Get("Content-Type"); ct != "application/json" {
				t.Errorf("Content-Type = %q, want application/json", ct)
			}
			var resp EvaluateResponse
			if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
				t.Fatalf("decode: %v", err)
			}
			if resp.Result != tt.want {
				t.Errorf("result = %v, want %v", resp.Result, tt.want)
			}
		})
	}
}

func TestEvaluateExpressionErrors(t *testing.T) {
	h := NewHandler(realEvaluator)

	tests := []struct {
		name     string
		body     string
		code     string
		position int
	}{
		{"division by zero", `{"expression":"1 ÷ 0"}`, "division_by_zero", 2},
		{"two operators", `{"expression":"4 + × 2"}`, "unexpected_token", 4},
		{"empty expression", `{"expression":""}`, "empty_expression", 0},
		{"missing expression field", `{}`, "empty_expression", 0},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := do(t, h, http.MethodPost, tt.body)

			if rec.Code != http.StatusBadRequest {
				t.Fatalf("status = %d, want 400; body: %s", rec.Code, rec.Body)
			}
			var resp ErrorResponse
			if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
				t.Fatalf("decode: %v", err)
			}
			if resp.Error.Code != tt.code {
				t.Errorf("code = %q, want %q", resp.Error.Code, tt.code)
			}
			if resp.Error.Position == nil || *resp.Error.Position != tt.position {
				t.Errorf("position = %v, want %d", resp.Error.Position, tt.position)
			}
			if resp.Error.Message == "" {
				t.Error("message is empty")
			}
		})
	}
}

func TestEvaluateRequestErrors(t *testing.T) {
	h := NewHandler(realEvaluator)

	tests := []struct {
		name string
		body string
	}{
		{"malformed JSON", `{"expression":`},
		{"empty body", ``},
		{"non-string expression", `{"expression":12}`},
		{"unknown field", `{"expression":"1+1","extra":true}`},
		{"trailing data", `{"expression":"1+1"}{}`},
		{"body too large", `{"expression":"` + strings.Repeat("1", maxBodyBytes) + `"}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := do(t, h, http.MethodPost, tt.body)

			if rec.Code != http.StatusBadRequest {
				t.Fatalf("status = %d, want 400; body: %s", rec.Code, rec.Body)
			}
			var raw map[string]map[string]any
			if err := json.NewDecoder(rec.Body).Decode(&raw); err != nil {
				t.Fatalf("decode: %v", err)
			}
			if raw["error"]["code"] != "invalid_request" {
				t.Errorf("code = %v, want invalid_request", raw["error"]["code"])
			}
			if _, ok := raw["error"]["position"]; ok {
				t.Error("request errors should not have a position")
			}
		})
	}
}

func TestEvaluateUnexpectedErrorIsHidden(t *testing.T) {
	failing := EvaluatorFunc(func(string) (float64, error) { return 0, errors.New("boom") })
	rec := do(t, NewHandler(failing), http.MethodPost, `{"expression":"1+1"}`)

	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("status = %d, want 500", rec.Code)
	}
	var resp ErrorResponse
	if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
		t.Fatalf("decode: %v", err)
	}
	if resp.Error.Code != "internal_error" || strings.Contains(resp.Error.Message, "boom") {
		t.Errorf("got %+v, want internal_error without internal details", resp.Error)
	}
}

func TestEvaluateRejectsOtherMethods(t *testing.T) {
	rec := do(t, NewHandler(realEvaluator), http.MethodGet, "")
	if rec.Code != http.StatusMethodNotAllowed {
		t.Fatalf("status = %d, want 405", rec.Code)
	}
}
