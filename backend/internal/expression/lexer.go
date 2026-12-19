package expression

import (
	"math"
	"strconv"
	"unicode"
)

type tokenKind int

const (
	tokenEOF tokenKind = iota
	tokenNumber
	tokenPlus
	tokenMinus
	tokenTimes
	tokenDivide
	tokenPower
	tokenSqrt
	tokenPercent
	tokenLeftParen
	tokenRightParen
)

type token struct {
	kind  tokenKind
	text  string
	value float64 // set for tokenNumber
	pos   int     // rune index in the expression
}

// symbols maps every accepted operator character, including ASCII aliases for
// the display symbols, to its token kind.
var symbols = map[rune]tokenKind{
	'+': tokenPlus,
	'-': tokenMinus, '−': tokenMinus,
	'*': tokenTimes, '×': tokenTimes,
	'/': tokenDivide, '÷': tokenDivide,
	'^': tokenPower,
	'√': tokenSqrt,
	'%': tokenPercent,
	'(': tokenLeftParen,
	')': tokenRightParen,
}

// tokenize splits the expression into tokens, ending with a tokenEOF.
func tokenize(text string) ([]token, error) {
	runes := []rune(text)
	var tokens []token

	for i := 0; i < len(runes); {
		r := runes[i]
		switch {
		case unicode.IsSpace(r):
			i++
		case isNumberRune(r):
			start := i
			for i < len(runes) && isNumberRune(runes[i]) {
				i++
			}
			tok, err := numberToken(string(runes[start:i]), start)
			if err != nil {
				return nil, err
			}
			tokens = append(tokens, tok)
		default:
			kind, ok := symbols[r]
			if !ok {
				return nil, newError(CodeInvalidCharacter, i, "invalid character %q", r)
			}
			tokens = append(tokens, token{kind: kind, text: string(r), pos: i})
			i++
		}
	}

	return append(tokens, token{kind: tokenEOF, pos: len(runes)}), nil
}

func isNumberRune(r rune) bool {
	return (r >= '0' && r <= '9') || r == '.'
}

func numberToken(text string, pos int) (token, error) {
	value, err := strconv.ParseFloat(text, 64)
	if err != nil || math.IsInf(value, 0) {
		return token{}, newError(CodeInvalidNumber, pos, "invalid number %q", text)
	}
	return token{kind: tokenNumber, text: text, value: value, pos: pos}, nil
}
