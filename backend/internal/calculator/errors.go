package calculator

import "errors"

// Sentinel errors returned by Calculate. Callers should compare with errors.Is,
// since some are wrapped with extra detail.
var (
	ErrUnknownOperation    = errors.New("unknown operation")
	ErrInvalidOperandCount = errors.New("invalid number of operands")
	ErrDivisionByZero      = errors.New("cannot divide by zero")
	ErrNegativeSqrt        = errors.New("cannot take the square root of a negative number")
	ErrNonFiniteResult     = errors.New("result is not a finite number")
)
