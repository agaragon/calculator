// Package api exposes expression evaluation over HTTP as a JSON REST endpoint.
package api

import (
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"

	"sezzle-calculator/backend/internal/expression"
)

// maxBodyBytes caps request bodies; real expressions are far shorter.
const maxBodyBytes = 4 << 10

// Evaluator is the behaviour the handler needs from the domain layer.
type Evaluator interface {
	Evaluate(expression string) (float64, error)
}

// EvaluatorFunc adapts a function to the Evaluator interface.
type EvaluatorFunc func(expression string) (float64, error)

func (f EvaluatorFunc) Evaluate(expression string) (float64, error) { return f(expression) }

// EvaluateRequest is the body of POST /evaluate.
type EvaluateRequest struct {
	Expression string `json:"expression"`
}

// EvaluateResponse is the success body of POST /evaluate.
type EvaluateResponse struct {
	Result float64 `json:"result"`
}

// ErrorResponse is the body of every error response.
type ErrorResponse struct {
	Error ErrorDetail `json:"error"`
}

// ErrorDetail carries a stable, machine-readable code, a human-readable
// message and, for expression errors, the character index of the problem.
type ErrorDetail struct {
	Code     string `json:"code"`
	Message  string `json:"message"`
	Position *int   `json:"position,omitempty"`
}

// NewHandler returns the HTTP routes for the API.
func NewHandler(evaluator Evaluator) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /evaluate", evaluateHandler(evaluator))
	return mux
}

func evaluateHandler(evaluator Evaluator) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		req, err := decodeRequest(w, r)
		if err != nil {
			writeError(w, http.StatusBadRequest, ErrorDetail{Code: "invalid_request", Message: err.Error()})
			return
		}

		result, err := evaluator.Evaluate(req.Expression)
		if err != nil {
			var exprErr *expression.Error
			if errors.As(err, &exprErr) {
				writeError(w, http.StatusBadRequest, ErrorDetail{
					Code:     exprErr.Code,
					Message:  exprErr.Message,
					Position: &exprErr.Position,
				})
				return
			}
			slog.Error("evaluate failed", "err", err)
			writeError(w, http.StatusInternalServerError, ErrorDetail{Code: "internal_error", Message: "internal server error"})
			return
		}

		writeJSON(w, http.StatusOK, EvaluateResponse{Result: result})
	}
}

func decodeRequest(w http.ResponseWriter, r *http.Request) (EvaluateRequest, error) {
	var req EvaluateRequest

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
	return req, nil
}

func writeError(w http.ResponseWriter, status int, detail ErrorDetail) {
	writeJSON(w, status, ErrorResponse{Error: detail})
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(body); err != nil {
		slog.Error("write response", "err", err)
	}
}
