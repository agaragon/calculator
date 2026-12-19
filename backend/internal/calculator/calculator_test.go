package calculator

import (
	"errors"
	"math"
	"testing"
)

func TestCalculate(t *testing.T) {
	tests := []struct {
		name      string
		operation string
		operands  []float64
		want      float64
	}{
		{"add", "add", []float64{2, 3}, 5},
		{"add negatives", "add", []float64{-2, -3}, -5},
		{"add decimals", "add", []float64{0.5, 0.25}, 0.75},
		{"subtract", "subtract", []float64{10, 4}, 6},
		{"subtract to negative", "subtract", []float64{4, 10}, -6},
		{"multiply", "multiply", []float64{6, 7}, 42},
		{"multiply by zero", "multiply", []float64{6, 0}, 0},
		{"divide", "divide", []float64{4200, 12}, 350},
		{"divide to fraction", "divide", []float64{1, 4}, 0.25},
		{"divide zero by number", "divide", []float64{0, 5}, 0},
		{"power", "power", []float64{2, 10}, 1024},
		{"power negative exponent", "power", []float64{2, -1}, 0.5},
		{"power zero exponent", "power", []float64{0, 0}, 1},
		{"sqrt", "sqrt", []float64{144}, 12},
		{"sqrt zero", "sqrt", []float64{0}, 0},
		{"percentage", "percentage", []float64{50}, 0.5},
		{"percentage negative", "percentage", []float64{-25}, -0.25},
	}

	calc := Default()
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := calc.Calculate(tt.operation, tt.operands)
			if err != nil {
				t.Fatalf("unexpected error: %v", err)
			}
			if math.Abs(got-tt.want) > 1e-12 {
				t.Errorf("got %v, want %v", got, tt.want)
			}
		})
	}
}

func TestCalculateErrors(t *testing.T) {
	tests := []struct {
		name      string
		operation string
		operands  []float64
		want      error
	}{
		{"unknown operation", "modulo", []float64{1, 2}, ErrUnknownOperation},
		{"empty operation", "", []float64{1, 2}, ErrUnknownOperation},
		{"too few operands", "add", []float64{1}, ErrInvalidOperandCount},
		{"too many operands", "add", []float64{1, 2, 3}, ErrInvalidOperandCount},
		{"no operands", "sqrt", nil, ErrInvalidOperandCount},
		{"unary with two operands", "sqrt", []float64{4, 9}, ErrInvalidOperandCount},
		{"division by zero", "divide", []float64{1, 0}, ErrDivisionByZero},
		{"zero divided by zero", "divide", []float64{0, 0}, ErrDivisionByZero},
		{"sqrt of negative", "sqrt", []float64{-1}, ErrNegativeSqrt},
		{"overflow", "multiply", []float64{math.MaxFloat64, 10}, ErrNonFiniteResult},
		{"power overflow", "power", []float64{10, 400}, ErrNonFiniteResult},
		{"zero to negative power", "power", []float64{0, -1}, ErrNonFiniteResult},
		{"fractional power of negative", "power", []float64{-8, 0.5}, ErrNonFiniteResult},
	}

	calc := Default()
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := calc.Calculate(tt.operation, tt.operands)
			if !errors.Is(err, tt.want) {
				t.Fatalf("got error %v, want %v", err, tt.want)
			}
			if got != 0 {
				t.Errorf("got result %v alongside an error, want 0", got)
			}
		})
	}
}

func TestRegistryIsExtensible(t *testing.T) {
	r := Registry{
		"negate": unary(func(a float64) (float64, error) { return -a, nil }),
	}
	got, err := r.Calculate("negate", []float64{3})
	if err != nil || got != -3 {
		t.Fatalf("got (%v, %v), want (-3, nil)", got, err)
	}
}
