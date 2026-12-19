package expression

import (
	"errors"
	"strings"
	"testing"
)

// TestParseTreeShape checks that the parser builds the right tree: precedence,
// associativity, unary minus, √, % and parentheses. The tree's shape decides the
// order of operations, so it is checked directly rather than only through results.
// Root.String() prints the tree in prefix notation: each "(op children...)" is one
// node, so "(× 2 (^ 3 2))" means × has children 2 and (^ 3 2). Comparing strings
// keeps cases on one line and ignores details like positions.
func TestParseTreeShape(t *testing.T) {
	tests := []struct {
		name string
		text string
		want string
	}{
		{"number", "42", "42"},
		{"decimal", "1.5", "1.5"},
		{"leading decimal point", ".5", "0.5"},
		{"mockup example", "4200 ÷ 12 + √144", "(+ (÷ 4200 12) (√ 144))"},
		{"multiplication before addition", "2 + 3 × 4", "(+ 2 (× 3 4))"},
		{"parentheses first", "(2 + 3) × 4", "(× (+ 2 3) 4)"},
		{"left-associative subtraction", "10 − 4 − 3", "(− (− 10 4) 3)"},
		{"left-associative division", "100 ÷ 10 ÷ 2", "(÷ (÷ 100 10) 2)"},
		{"right-associative power", "2 ^ 3 ^ 2", "(^ 2 (^ 3 2))"},
		{"power before multiplication", "2 × 3 ^ 2", "(× 2 (^ 3 2))"},
		{"negation applies after power", "-2^2", "(− (^ 2 2))"},
		{"negative exponent", "2^-1", "(^ 2 (− 1))"},
		{"negative operand", "5 × -1", "(× 5 (− 1))"},
		{"double negation", "--3", "(− (− 3))"},
		{"unary plus is dropped", "+3", "3"},
		{"subtracting a negative", "2--3", "(− 2 (− 3))"},
		{"square root binds tightly", "√144 + 1", "(+ (√ 144) 1)"},
		{"nested square roots", "√√16", "(√ (√ 16))"},
		{"square root of a group", "√(9 + 16)", "(√ (+ 9 16))"},
		{"square root before power", "√4^2", "(^ (√ 4) 2)"},
		{"square root of a negative", "√-4", "(√ (− 4))"},
		{"percentage", "50%", "(% 50)"},
		{"percentage of a sum", "(150 + 50)%", "(% (+ 150 50))"},
		{"percentage before power", "50%^2", "(^ (% 50) 2)"},
		{"nested parentheses", "((1))", "1"},
		{"ASCII aliases", "8*2/4-1", "(− (÷ (× 8 2) 4) 1)"},
		{"whitespace is ignored", "  1\t+\n2 ", "(+ 1 2)"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			tree, err := Parse(tt.text)
			if err != nil {
				t.Fatalf("Parse(%q): %v", tt.text, err)
			}
			if got := tree.Root.String(); got != tt.want {
				t.Errorf("Parse(%q) = %s, want %s", tt.text, got, tt.want)
			}
			if tree.Text != tt.text {
				t.Errorf("Text = %q, want %q", tree.Text, tt.text)
			}
		})
	}
}

// TestEvaluate checks the numbers a whole expression produces, end to end:
// parsing plus evaluation. Where TestParseTreeShape proves the grouping is right,
// these cases prove each operator computes the right value, including the less
// obvious rules such as -2^2 = -4 and right-associative powers (2^3^2 = 512).
func TestEvaluate(t *testing.T) {
	tests := []struct {
		text string
		want float64
	}{
		{"4200 ÷ 12 + √144", 362},
		{"2 + 3 × 4", 14},
		{"(2 + 3) × 4", 20},
		{"-2^2", -4},
		{"(-2)^2", 4},
		{"2^-1", 0.5},
		{"2^3^2", 512},
		{"10 − 4 − 3", 3},
		{"5 × -1", -5},
		{"50%", 0.5},
		{"200 × 10%", 20},
		{"√(9 + 16)", 5},
		{"0 × -1", 0},
		{"1.5 + .5", 2},
	}
	for _, tt := range tests {
		t.Run(tt.text, func(t *testing.T) {
			got, err := Evaluate(tt.text)
			if err != nil {
				t.Fatalf("Evaluate(%q): %v", tt.text, err)
			}
			if got != tt.want {
				t.Errorf("Evaluate(%q) = %v, want %v", tt.text, got, tt.want)
			}
		})
	}
}

// TestEvaluateErrors checks that every invalid expression fails with the right
// error code and position. Codes are part of the API contract, and the frontend
// moves the caret to the position, so both must be exact. Positions point at the
// offending token for parsing errors and at the failing operator for evaluation
// errors, even when that operator sits deep inside the tree.
func TestEvaluateErrors(t *testing.T) {
	tests := []struct {
		name     string
		text     string
		code     string
		position int
	}{
		{"empty", "", CodeEmptyExpression, 0},
		{"only spaces", "   ", CodeEmptyExpression, 0},
		{"letter", "2 + a", CodeInvalidCharacter, 4},
		{"unsupported symbol", "7 mod 2", CodeInvalidCharacter, 2},
		{"two decimal points", "1 + 1.2.3", CodeInvalidNumber, 4},
		{"lone decimal point", ".", CodeInvalidNumber, 0},
		{"two operators", "4 + × 2", CodeUnexpectedToken, 4},
		{"leading operator", "× 2", CodeUnexpectedToken, 0},
		{"implicit multiplication with group", "2(3)", CodeUnexpectedToken, 1},
		{"implicit multiplication with root", "2√9", CodeUnexpectedToken, 1},
		{"two numbers", "1 2", CodeUnexpectedToken, 2},
		{"empty parentheses", "()", CodeUnexpectedToken, 1},
		{"junk inside parentheses", "(1 2)", CodeUnexpectedToken, 3},
		{"trailing operator", "4 +", CodeUnexpectedEnd, 3},
		{"trailing root", "√", CodeUnexpectedEnd, 1},
		{"unclosed parenthesis", "(1 + 2", CodeMissingClosingParenthesis, 6},
		{"unmatched closing parenthesis", "1 + 2)", CodeUnmatchedClosingParenthesis, 5},
		{"division by zero", "1 ÷ 0", CodeDivisionByZero, 2},
		{"division by a zero expression", "4 + 1 / (2 - 2)", CodeDivisionByZero, 6},
		{"negative square root", "√-4", CodeNegativeSqrt, 0},
		{"error inside a negation", "-(1 ÷ 0)", CodeDivisionByZero, 4},
		{"error in a left operand", "(1 ÷ 0) + 1", CodeDivisionByZero, 3},
		{"error in a right operand", "1 + 1 ÷ 0", CodeDivisionByZero, 6},
		{"error in a root's operand", "√(1 ÷ 0)", CodeDivisionByZero, 4},
		{"missing exponent", "2^", CodeUnexpectedEnd, 2},
		{"missing negated operand", "-", CodeUnexpectedEnd, 1},
		{"missing root operand after sign", "√-", CodeUnexpectedEnd, 2},
		{"missing operand in group", "(", CodeUnexpectedEnd, 1},
		{"missing operand after percentage", "5% +", CodeUnexpectedEnd, 4},
		{"overflow", "10 ^ 400", CodeResultTooLarge, 3},
		{"negative overflow", "(0 - 10^300) × 10^300", CodeResultTooLarge, 13},
		{"tower of powers", "8^8^8^8^8^8^8", CodeResultTooLarge, 9},
		{"zero to a negative power", "0^-1", CodeDivisionByZero, 1},
		{"zero to the zero", "0^0", CodeZeroToTheZero, 1},
		{"zero to the zero from expressions", "(1 - 1) ^ (2 - 2)", CodeZeroToTheZero, 8},
		{"fractional power of a negative", "(-8)^0.5", CodeUndefinedResult, 4},
		{"overflowing product", "10^300 × 10^300", CodeResultTooLarge, 7},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := Evaluate(tt.text)

			var exprErr *Error
			if !errors.As(err, &exprErr) {
				t.Fatalf("Evaluate(%q) = %v, %v; want an *Error", tt.text, got, err)
			}
			if exprErr.Code != tt.code || exprErr.Position != tt.position {
				t.Errorf("Evaluate(%q) error = %s at %d (%q), want %s at %d",
					tt.text, exprErr.Code, exprErr.Position, exprErr.Message, tt.code, tt.position)
			}
			if exprErr.Message == "" || err.Error() == "" {
				t.Error("error message is empty")
			}
		})
	}
}

// TestPositionsCountCharactersNotBytes guards against a subtle bug: Go strings are
// UTF-8 bytes, and "×" and "÷" take two bytes each. Counting bytes would shift
// every later position, and the frontend's caret would land in the wrong place.
// Positions must be character (rune) indexes.
func TestPositionsCountCharactersNotBytes(t *testing.T) {
	_, err := Evaluate("2 × 3 ÷ 0")

	var exprErr *Error
	if !errors.As(err, &exprErr) || exprErr.Position != 6 {
		t.Fatalf("got %v, want division_by_zero at 6", err)
	}
}

// TestMaxLengthCountsCharacters checks the length limit in characters, not
// bytes: 60 "√" are 180 bytes in UTF-8 but must still be accepted, while one
// more character is rejected, with the position where the excess starts.
func TestMaxLengthCountsCharacters(t *testing.T) {
	if _, err := Parse(strings.Repeat("√", MaxLength-1) + "4"); err != nil {
		t.Fatalf("%d characters: got %v, want no error", MaxLength, err)
	}

	_, err := Parse(strings.Repeat("1", MaxLength+1))
	var exprErr *Error
	if !errors.As(err, &exprErr) || exprErr.Code != CodeExpressionTooLong || exprErr.Position != MaxLength {
		t.Fatalf("%d characters: got %v, want %s at %d", MaxLength+1, err, CodeExpressionTooLong, MaxLength)
	}
}

// TestHugeNumberLiteral checks the lexer on its own: through Parse, the length
// limit stops any literal long enough to overflow a float64 (over 308 digits).
func TestHugeNumberLiteral(t *testing.T) {
	_, err := tokenize(strings.Repeat("9", 400))
	var exprErr *Error
	if !errors.As(err, &exprErr) || exprErr.Code != CodeInvalidNumber || exprErr.Position != 0 {
		t.Fatalf("got %v, want %s at 0", err, CodeInvalidNumber)
	}
}

// TestNegativeZeroIsNormalized checks that "-0" evaluates to 0, not -0. Floats
// have a signed zero, and -0 == 0 is true, so the second check uses 1/got, which
// is -Inf only for -0. Without this, a result could be shown as "-0".
func TestNegativeZeroIsNormalized(t *testing.T) {
	got, err := Evaluate("-0")
	if err != nil {
		t.Fatal(err)
	}
	if got != 0 || 1/got < 0 {
		t.Errorf("got %v, want +0", got)
	}
}
