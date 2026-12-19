package expression

import "fmt"

// Error codes. They are part of the API contract, so keep them stable.
const (
	// Parsing errors.
	CodeExpressionTooLong           = "expression_too_long"
	CodeEmptyExpression             = "empty_expression"
	CodeInvalidCharacter            = "invalid_character"
	CodeInvalidNumber               = "invalid_number"
	CodeUnexpectedToken             = "unexpected_token"
	CodeUnexpectedEnd               = "unexpected_end"
	CodeMissingClosingParenthesis   = "missing_closing_parenthesis"
	CodeUnmatchedClosingParenthesis = "unmatched_closing_parenthesis"

	// Evaluation errors.
	CodeDivisionByZero  = "division_by_zero"
	CodeNegativeSqrt    = "negative_sqrt"
	CodeZeroToTheZero   = "zero_to_the_zero"
	CodeResultTooLarge  = "result_too_large" // beyond the largest float64, about 1.8e308
	CodeUndefinedResult = "undefined_result" // not a real number, e.g. (-8) ^ 0.5
)

// MaxLength is the longest expression accepted, in characters (runes). The
// frontend enforces the same limit while editing.
const MaxLength = 60

// Error describes why an expression could not be parsed or evaluated.
// Position is the index, in characters (runes), where the problem was found.
type Error struct {
	Code     string
	Message  string
	Position int
}

func (e *Error) Error() string {
	return fmt.Sprintf("%s at position %d", e.Message, e.Position)
}

func newError(code string, position int, format string, args ...any) *Error {
	return &Error{Code: code, Message: fmt.Sprintf(format, args...), Position: position}
}
