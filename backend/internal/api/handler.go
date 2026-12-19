// Package api exposes the calculator over HTTP as a JSON REST endpoint.
package api

import (
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"

	"sezzle-calculator/backend/internal/calculator"
)

// maxBodyBytes caps request bodies; a valid request is a few dozen bytes.
const maxBodyBytes = 4 << 10

// Calculator is the behaviour the handler needs from the domain layer.
type Calculator interface {
	Calculate(operation string, operands []float64) (float64, error)
}

// CalculateRequest is the body of POST /calculate.
type CalculateRequest struct {
	Operation string    `json:"operation"`
	Operands  []float64 `json:"operands"`
}

// CalculateResponse is the success body of POST /calculate.
type CalculateResponse struct {
	Result float64 `json:"result"`
}

// ErrorResponse is the body of every error response.
type ErrorResponse struct {
	Error ErrorDetail `json:"error"`
}

// ErrorDetail carries a stable, machine-readable code and a human-readable message.
type ErrorDetail struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

// NewHandler returns the HTTP routes for the calculator API.
func NewHandler(calc Calculator) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /calculate", calculateHandler(calc))
	return mux
}

func calculateHandler(calc Calculator) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		req, err := decodeRequest(w, r)
		if err != nil {
			writeError(w, http.StatusBadRequest, "invalid_request", err.Error())
			return
		}

		result, err := calc.Calculate(req.Operation, req.Operands)
		if err != nil {
			status, code := classify(err)
			if status == http.StatusInternalServerError {
				slog.Error("calculate failed", "operation", req.Operation, "err", err)
				writeError(w, status, code, "internal server error")
				return
			}
			writeError(w, status, code, err.Error())
			return
		}

		writeJSON(w, http.StatusOK, CalculateResponse{Result: result})
	}
}

func decodeRequest(w http.ResponseWriter, r *http.Request) (CalculateRequest, error) {
	var req CalculateRequest

	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxBodyBytes))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&req); err != nil {
		var maxErr *http.MaxBytesError
		if errors.As(err, &maxErr) {
			return req, errors.New("request body is too large")
		}
		return req, errors.New("request body must be valid JSON: " + err.Error())
	}
	if err := dec.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		return req, errors.New("request body must contain a single JSON object")
	}
	if req.Operation == "" {
		return req, errors.New(`"operation" is required`)
	}
	return req, nil
}

// classify maps domain errors to an HTTP status and an API error code.
func classify(err error) (int, string) {
	switch {
	case errors.Is(err, calculator.ErrUnknownOperation):
		return http.StatusBadRequest, "unknown_operation"
	case errors.Is(err, calculator.ErrInvalidOperandCount):
		return http.StatusBadRequest, "invalid_operand_count"
	case errors.Is(err, calculator.ErrDivisionByZero):
		return http.StatusBadRequest, "division_by_zero"
	case errors.Is(err, calculator.ErrNegativeSqrt):
		return http.StatusBadRequest, "negative_sqrt"
	case errors.Is(err, calculator.ErrNonFiniteResult):
		return http.StatusBadRequest, "non_finite_result"
	default:
		return http.StatusInternalServerError, "internal_error"
	}
}

func writeError(w http.ResponseWriter, status int, code, message string) {
	writeJSON(w, status, ErrorResponse{Error: ErrorDetail{Code: code, Message: message}})
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(body); err != nil {
		slog.Error("write response", "err", err)
	}
}
