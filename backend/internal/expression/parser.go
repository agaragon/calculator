// Package expression parses arithmetic expressions into a syntax tree and
// evaluates them.
//
// Grammar, from lowest to highest precedence:
//
//	expr           := additive
//	additive       := multiplicative (('+' | '−') multiplicative)*
//	multiplicative := unary (('×' | '÷') unary)*
//	unary          := ('−' | '+') unary | power
//	power          := postfix ('^' unary)?
//	postfix        := prefix '%'*
//	prefix         := '√' '−'? prefix | primary
//	primary        := number | '(' expr ')'
//
// So -2^2 is -(2^2), 2^3^2 is 2^(3^2), and 2^-1 is allowed. √ binds tighter
// than ^ (√4^2 is (√4)^2) and accepts a sign, so √-4 reports negative_sqrt.
package expression

import "unicode/utf8"

// Parse turns the expression text into a syntax tree. Expressions longer than
// MaxLength characters are rejected before parsing.
func Parse(text string) (*SyntaxTree, error) {
	if utf8.RuneCountInString(text) > MaxLength {
		return nil, newError(CodeExpressionTooLong, MaxLength, "expression is longer than %d characters", MaxLength)
	}
	tokens, err := tokenize(text)
	if err != nil {
		return nil, err
	}
	p := &parser{tokens: tokens}

	if p.peek().kind == tokenEOF {
		return nil, newError(CodeEmptyExpression, 0, "expression is empty")
	}
	root, err := p.additive()
	if err != nil {
		return nil, err
	}
	if tok := p.peek(); tok.kind != tokenEOF {
		if tok.kind == tokenRightParen {
			return nil, newError(CodeUnmatchedClosingParenthesis, tok.pos, `")" has no matching "("`)
		}
		return nil, unexpected(tok)
	}
	return &SyntaxTree{Text: text, Root: root}, nil
}

// Evaluate parses and evaluates the expression text.
func Evaluate(text string) (float64, error) {
	tree, err := Parse(text)
	if err != nil {
		return 0, err
	}
	return tree.Evaluate()
}

type parser struct {
	tokens []token
	next   int
}

func (p *parser) peek() token { return p.tokens[p.next] }

func (p *parser) advance() token {
	tok := p.tokens[p.next]
	if tok.kind != tokenEOF {
		p.next++
	}
	return tok
}

func (p *parser) additive() (Operation, error) {
	return p.binaryLevel(additiveOperators, p.multiplicative)
}

func (p *parser) multiplicative() (Operation, error) {
	return p.binaryLevel(multiplicativeOperators, p.unary)
}

// binaryLevel parses a left-associative chain of operands joined by operators.
func (p *parser) binaryLevel(operators map[tokenKind]*BinaryOperator, operand func() (Operation, error)) (Operation, error) {
	left, err := operand()
	if err != nil {
		return nil, err
	}
	for {
		op, ok := operators[p.peek().kind]
		if !ok {
			return left, nil
		}
		tok := p.advance()
		right, err := operand()
		if err != nil {
			return nil, err
		}
		left = &BinaryOperation{Operator: op, Left: left, Right: right, Pos: tok.pos}
	}
}

func (p *parser) unary() (Operation, error) {
	switch p.peek().kind {
	case tokenMinus:
		tok := p.advance()
		operand, err := p.unary()
		if err != nil {
			return nil, err
		}
		return &UnaryOperation{Operator: Negate, Operand: operand, Pos: tok.pos}, nil
	case tokenPlus:
		p.advance()
		return p.unary()
	default:
		return p.power()
	}
}

func (p *parser) power() (Operation, error) {
	base, err := p.postfix()
	if err != nil {
		return nil, err
	}
	if p.peek().kind != tokenPower {
		return base, nil
	}
	tok := p.advance()
	exponent, err := p.unary()
	if err != nil {
		return nil, err
	}
	return &BinaryOperation{Operator: Power, Left: base, Right: exponent, Pos: tok.pos}, nil
}

func (p *parser) postfix() (Operation, error) {
	operand, err := p.prefix()
	if err != nil {
		return nil, err
	}
	for p.peek().kind == tokenPercent {
		tok := p.advance()
		operand = &UnaryOperation{Operator: Percent, Operand: operand, Pos: tok.pos}
	}
	return operand, nil
}

func (p *parser) prefix() (Operation, error) {
	if p.peek().kind != tokenSqrt {
		return p.primary()
	}
	tok := p.advance()
	var sign *token
	if p.peek().kind == tokenMinus {
		minus := p.advance()
		sign = &minus
	}
	operand, err := p.prefix()
	if err != nil {
		return nil, err
	}
	if sign != nil {
		operand = &UnaryOperation{Operator: Negate, Operand: operand, Pos: sign.pos}
	}
	return &UnaryOperation{Operator: SquareRoot, Operand: operand, Pos: tok.pos}, nil
}

func (p *parser) primary() (Operation, error) {
	tok := p.advance()
	switch tok.kind {
	case tokenNumber:
		return &NumberLiteral{Value: tok.value}, nil
	case tokenLeftParen:
		inner, err := p.additive()
		if err != nil {
			return nil, err
		}
		switch closing := p.peek(); closing.kind {
		case tokenRightParen:
			p.advance()
			return inner, nil
		case tokenEOF:
			return nil, newError(CodeMissingClosingParenthesis, closing.pos, `missing ")"`)
		default:
			return nil, unexpected(closing)
		}
	case tokenRightParen:
		return nil, newError(CodeUnexpectedToken, tok.pos, `expected a number before ")"`)
	default:
		return nil, unexpected(tok)
	}
}

func unexpected(tok token) *Error {
	if tok.kind == tokenEOF {
		return newError(CodeUnexpectedEnd, tok.pos, "expression is incomplete")
	}
	return newError(CodeUnexpectedToken, tok.pos, "unexpected %q", tok.text)
}
