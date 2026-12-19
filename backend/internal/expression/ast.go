package expression

import (
	"fmt"
	"math"
	"strconv"
)

// SyntaxTree is a parsed expression. Root is the top operation; evaluating it
// evaluates the whole tree, children first.
type SyntaxTree struct {
	Text string
	Root Operation
}

// Evaluate computes the value of the expression.
func (t *SyntaxTree) Evaluate() (float64, error) {
	result, err := t.Root.Evaluate()
	if err != nil {
		return 0, err
	}
	return result + 0, nil // normalizes -0 to 0
}

// Operation is a node of the syntax tree.
type Operation interface {
	Evaluate() (float64, error)
	// String renders the subtree in prefix notation, e.g. "(+ 1 (× 2 3))".
	String() string
}

// NumberLiteral is a leaf holding a number.
type NumberLiteral struct {
	Value float64
}

func (n *NumberLiteral) Evaluate() (float64, error) { return n.Value, nil }

func (n *NumberLiteral) String() string { return strconv.FormatFloat(n.Value, 'f', -1, 64) }

// UnaryOperation applies an operator to one operand.
type UnaryOperation struct {
	Operator *UnaryOperator
	Operand  Operation
	Pos      int
}

func (u *UnaryOperation) Evaluate() (float64, error) {
	x, err := u.Operand.Evaluate()
	if err != nil {
		return 0, err
	}
	result, opErr := u.Operator.Apply(x)
	return checkResult(result, opErr, u.Pos)
}

func (u *UnaryOperation) String() string {
	return fmt.Sprintf("(%s %s)", u.Operator.Symbol, u.Operand)
}

// BinaryOperation applies an operator to two operands.
type BinaryOperation struct {
	Operator    *BinaryOperator
	Left, Right Operation
	Pos         int
}

func (b *BinaryOperation) Evaluate() (float64, error) {
	left, err := b.Left.Evaluate()
	if err != nil {
		return 0, err
	}
	right, err := b.Right.Evaluate()
	if err != nil {
		return 0, err
	}
	result, opErr := b.Operator.Apply(left, right)
	return checkResult(result, opErr, b.Pos)
}

func (b *BinaryOperation) String() string {
	return fmt.Sprintf("(%s %s %s)", b.Operator.Symbol, b.Left, b.Right)
}

// checkResult attaches the operator's position to an error, and rejects
// results that overflow or are undefined, which JSON can't represent anyway.
func checkResult(result float64, err *Error, pos int) (float64, error) {
	if err != nil {
		positioned := *err
		positioned.Position = pos
		return 0, &positioned
	}
	if math.IsInf(result, 0) {
		return 0, newError(CodeResultTooLarge, pos, "result is too large to calculate")
	}
	if math.IsNaN(result) {
		return 0, newError(CodeUndefinedResult, pos, "result is not a real number")
	}
	return result, nil
}
