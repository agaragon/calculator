// Package calculator holds the arithmetic domain logic. It knows nothing about
// HTTP: operations are looked up by name in a Registry and applied to operands.
package calculator

import (
	"fmt"
	"math"
)

// Operation describes one calculator operation.
type Operation struct {
	// Arity is the exact number of operands the operation takes.
	Arity int
	// Apply computes the result. It may assume len(operands) == Arity.
	Apply func(operands []float64) (float64, error)
}

// Registry maps operation names (as used by the API) to their implementation.
// Adding an operation means adding an entry here; nothing else needs to change.
type Registry map[string]Operation

// Default returns the registry with every supported operation.
func Default() Registry {
	return Registry{
		"add":        binary(func(a, b float64) (float64, error) { return a + b, nil }),
		"subtract":   binary(func(a, b float64) (float64, error) { return a - b, nil }),
		"multiply":   binary(func(a, b float64) (float64, error) { return a * b, nil }),
		"divide":     binary(divide),
		"power":      binary(func(a, b float64) (float64, error) { return math.Pow(a, b), nil }),
		"sqrt":       unary(sqrt),
		"percentage": unary(func(a float64) (float64, error) { return a / 100, nil }),
	}
}

// Calculate applies the named operation to the operands.
func (r Registry) Calculate(name string, operands []float64) (float64, error) {
	op, ok := r[name]
	if !ok {
		return 0, fmt.Errorf("%w: %q", ErrUnknownOperation, name)
	}
	if len(operands) != op.Arity {
		return 0, fmt.Errorf("%w: %s expects %d, got %d", ErrInvalidOperandCount, name, op.Arity, len(operands))
	}

	result, err := op.Apply(operands)
	if err != nil {
		return 0, err
	}
	// Guards every operation against overflow (e.g. 1e308 * 10) and undefined
	// results (e.g. power(-8, 0.5)), which JSON cannot represent anyway.
	if math.IsNaN(result) || math.IsInf(result, 0) {
		return 0, ErrNonFiniteResult
	}
	return result, nil
}

func divide(a, b float64) (float64, error) {
	if b == 0 {
		return 0, ErrDivisionByZero
	}
	return a / b, nil
}

func sqrt(a float64) (float64, error) {
	if a < 0 {
		return 0, ErrNegativeSqrt
	}
	return math.Sqrt(a), nil
}

func unary(f func(a float64) (float64, error)) Operation {
	return Operation{Arity: 1, Apply: func(x []float64) (float64, error) { return f(x[0]) }}
}

func binary(f func(a, b float64) (float64, error)) Operation {
	return Operation{Arity: 2, Apply: func(x []float64) (float64, error) { return f(x[0], x[1]) }}
}
