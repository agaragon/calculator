package expression

import "math"

// UnaryOperator is an operator with one operand, such as √ or %.
type UnaryOperator struct {
	Symbol string
	Apply  func(x float64) (float64, *Error)
}

// BinaryOperator is an operator with two operands, such as + or ×.
type BinaryOperator struct {
	Symbol string
	Apply  func(a, b float64) (float64, *Error)
}

// The supported operators. Adding one means declaring it here and giving it a
// place in the grammar (see parser.go). Errors returned by Apply get their
// position from the node that applies the operator.
var (
	Negate = &UnaryOperator{Symbol: "−", Apply: func(x float64) (float64, *Error) { return -x, nil }}

	SquareRoot = &UnaryOperator{Symbol: "√", Apply: func(x float64) (float64, *Error) {
		if x < 0 {
			return 0, &Error{Code: CodeNegativeSqrt, Message: "cannot take the square root of a negative number"}
		}
		return math.Sqrt(x), nil
	}}

	Percent = &UnaryOperator{Symbol: "%", Apply: func(x float64) (float64, *Error) { return x / 100, nil }}

	Add      = &BinaryOperator{Symbol: "+", Apply: func(a, b float64) (float64, *Error) { return a + b, nil }}
	Subtract = &BinaryOperator{Symbol: "−", Apply: func(a, b float64) (float64, *Error) { return a - b, nil }}
	Multiply = &BinaryOperator{Symbol: "×", Apply: func(a, b float64) (float64, *Error) { return a * b, nil }}

	Divide = &BinaryOperator{Symbol: "÷", Apply: func(a, b float64) (float64, *Error) {
		if b == 0 {
			return 0, &Error{Code: CodeDivisionByZero, Message: "cannot divide by zero"}
		}
		return a / b, nil
	}}

	Power = &BinaryOperator{Symbol: "^", Apply: func(a, b float64) (float64, *Error) {
		if a == 0 && b == 0 {
			// Go's math.Pow returns 1 here by convention, but 0 ^ 0 has no agreed value.
			return 0, &Error{Code: CodeZeroToTheZero, Message: "zero raised to zero is unspecified"}
		}
		if a == 0 && b < 0 {
			// 0 ^ -n is 1 ÷ 0 ^ n.
			return 0, &Error{Code: CodeDivisionByZero, Message: "cannot divide by zero"}
		}
		return math.Pow(a, b), nil
	}}
)

// Operators available at each precedence level of the grammar.
var (
	additiveOperators       = map[tokenKind]*BinaryOperator{tokenPlus: Add, tokenMinus: Subtract}
	multiplicativeOperators = map[tokenKind]*BinaryOperator{tokenTimes: Multiply, tokenDivide: Divide}
)
