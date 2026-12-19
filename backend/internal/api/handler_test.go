package api

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"sezzle-calculator/backend/internal/calculator"
)

func do(t *testing.T, h http.Handler, method, body string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, "/calculate", strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func TestCalculateSuccess(t *testing.T) {
	h := NewHandler(calculator.Default())

	tests := []struct {
		body string
		want float64
	}{
		{`{"operation":"add","operands":[2,3]}`, 5},
		{`{"operation":"divide","operands":[4200,12]}`, 350},
		{`{"operation":"sqrt","operands":[144]}`, 12},
		{`{"operation":"percentage","operands":[50]}`, 0.5},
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
			var resp CalculateResponse
			if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
				t.Fatalf("decode: %v", err)
			}
			if resp.Result != tt.want {
				t.Errorf("result = %v, want %v", resp.Result, tt.want)
			}
		})
	}
}

func TestCalculateErrors(t *testing.T) {
	h := NewHandler(calculator.Default())

	tests := []struct {
		name string
		body string
		code string
	}{
		{"division by zero", `{"operation":"divide","operands":[1,0]}`, "division_by_zero"},
		{"negative sqrt", `{"operation":"sqrt","operands":[-4]}`, "negative_sqrt"},
		{"overflow", `{"operation":"power","operands":[10,400]}`, "non_finite_result"},
		{"unknown operation", `{"operation":"modulo","operands":[1,2]}`, "unknown_operation"},
		{"wrong operand count", `{"operation":"add","operands":[1]}`, "invalid_operand_count"},
		{"missing operands", `{"operation":"add"}`, "invalid_operand_count"},
		{"missing operation", `{"operands":[1,2]}`, "invalid_request"},
		{"malformed JSON", `{"operation":`, "invalid_request"},
		{"empty body", ``, "invalid_request"},
		{"non-numeric operand", `{"operation":"add","operands":["1",2]}`, "invalid_request"},
		{"unknown field", `{"operation":"add","operands":[1,2],"extra":true}`, "invalid_request"},
		{"trailing data", `{"operation":"add","operands":[1,2]}{}`, "invalid_request"},
		{"body too large", `{"operation":"add","operands":[1,2],"pad":"` + strings.Repeat("x", maxBodyBytes) + `"}`, "invalid_request"},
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
				t.Errorf("code = %q, want %q (message: %q)", resp.Error.Code, tt.code, resp.Error.Message)
			}
			if resp.Error.Message == "" {
				t.Error("message is empty")
			}
		})
	}
}

type failingCalculator struct{}

func (failingCalculator) Calculate(string, []float64) (float64, error) {
	return 0, errors.New("boom")
}

func TestCalculateUnexpectedErrorIsHidden(t *testing.T) {
	rec := do(t, NewHandler(failingCalculator{}), http.MethodPost, `{"operation":"add","operands":[1,2]}`)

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

func TestCalculateRejectsOtherMethods(t *testing.T) {
	rec := do(t, NewHandler(calculator.Default()), http.MethodGet, "")
	if rec.Code != http.StatusMethodNotAllowed {
		t.Fatalf("status = %d, want 405", rec.Code)
	}
}
