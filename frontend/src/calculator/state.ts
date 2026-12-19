import type { Operation } from '../api/calculatorClient'
import { formatInput } from '../format'

export type BinaryOperator = Extract<Operation, 'add' | 'subtract' | 'multiply' | 'divide' | 'power'>
export type UnaryOperator = Extract<Operation, 'sqrt' | 'percentage'>

export const BINARY_SYMBOLS: Record<BinaryOperator, string> = {
  add: '+',
  subtract: '−',
  multiply: '×',
  divide: '÷',
  power: '^',
}

/** Longest number (in digits) the user can type; keeps input within float64 precision. */
export const MAX_DIGITS = 15

export interface CalculatorState {
  /** The current value as text: what the user is typing, or the last result. */
  input: string
  /** How the current value appears in the expression when it came from √ or %, e.g. "√144". */
  unaryLabel: string | null
  /** Committed expression tokens, e.g. ["4,200", "÷", "12", "+"]. */
  expression: string[]
  /** Left operand of the pending operation. */
  accumulator: number | null
  pendingOperator: BinaryOperator | null
  /** True once a right operand has been entered for the pending operator. */
  hasOperand: boolean
  /** True when the next digit should replace the input instead of extending it. */
  overwrite: boolean
  /** True right after "=": the expression shows the finished calculation. */
  evaluated: boolean
  loading: boolean
  error: string | null
}

/** Actions that only change local input; they never need the backend. */
export type InputAction =
  | { type: 'digit'; digit: string }
  | { type: 'decimal' }
  | { type: 'backspace' }
  | { type: 'toggleSign' }
  | { type: 'clear' }

export type CalculatorAction =
  | InputAction
  | { type: 'binaryApplied'; operator: BinaryOperator; result?: number }
  | { type: 'equalsApplied'; result: number }
  | { type: 'unaryApplied'; operator: UnaryOperator; result: number }
  | { type: 'requestStarted' }
  | { type: 'requestFailed'; message: string }

export const initialState: CalculatorState = {
  input: '0',
  unaryLabel: null,
  expression: [],
  accumulator: null,
  pendingOperator: null,
  hasOperand: false,
  overwrite: false,
  evaluated: false,
  loading: false,
  error: null,
}

/** How the current value is written in the expression line. */
export function currentLabel(state: CalculatorState): string {
  return state.unaryLabel ?? formatInput(state.input)
}

/**
 * The backend call needed to resolve the pending operation before the next
 * operator or "=", or null when there is nothing to compute yet.
 */
export function pendingCalculation(
  state: CalculatorState,
): { operation: BinaryOperator; operands: [number, number] } | null {
  if (state.pendingOperator === null || state.accumulator === null || !state.hasOperand) {
    return null
  }
  return { operation: state.pendingOperator, operands: [state.accumulator, Number(state.input)] }
}

/** What the display shows: the expression line and the main value. */
export function selectDisplay(state: CalculatorState): { expression: string; value: string } {
  return { expression: state.expression.join(' '), value: formatInput(state.input) }
}

function digitCount(input: string): number {
  return input.replace(/[^0-9]/g, '').length
}

/** Fields every completed action resets. */
const settled = { loading: false, error: null } as const

export function calculatorReducer(state: CalculatorState, action: CalculatorAction): CalculatorState {
  switch (action.type) {
    case 'digit': {
      const base = state.evaluated ? initialState : state
      if (base.overwrite) {
        return { ...base, ...settled, input: action.digit, unaryLabel: null, overwrite: false, hasOperand: true }
      }
      if (digitCount(base.input) >= MAX_DIGITS) {
        return { ...base, ...settled }
      }
      const input =
        base.input === '0' ? action.digit : base.input === '-0' ? `-${action.digit}` : base.input + action.digit
      return { ...base, ...settled, input, unaryLabel: null, hasOperand: true }
    }

    case 'decimal': {
      const base = state.evaluated ? initialState : state
      if (base.overwrite) {
        return { ...base, ...settled, input: '0.', unaryLabel: null, overwrite: false, hasOperand: true }
      }
      if (base.input.includes('.')) {
        return { ...base, ...settled }
      }
      return { ...base, ...settled, input: `${base.input}.`, unaryLabel: null, hasOperand: true }
    }

    case 'backspace': {
      // Results can't be edited digit by digit, only replaced.
      if (state.overwrite || state.evaluated) {
        return { ...state, ...settled }
      }
      const trimmed = state.input.slice(0, -1)
      const input = trimmed === '' || trimmed === '-' ? '0' : trimmed
      return { ...state, ...settled, input }
    }

    case 'toggleSign': {
      if (state.overwrite && state.pendingOperator !== null && !state.hasOperand) {
        // Right after an operator: start typing a negative operand.
        return { ...state, ...settled, input: '-0', unaryLabel: null, overwrite: false, hasOperand: true }
      }
      const input = state.input.startsWith('-') ? state.input.slice(1) : `-${state.input}`
      const restart = state.evaluated ? { expression: [], evaluated: false } : {}
      return { ...state, ...settled, ...restart, input, unaryLabel: null }
    }

    case 'clear':
      return initialState

    case 'binaryApplied': {
      const symbol = BINARY_SYMBOLS[action.operator]
      const label = currentLabel(state)

      if (state.pendingOperator !== null && state.hasOperand) {
        if (action.result === undefined) return state
        return {
          ...state,
          ...settled,
          expression: [...state.expression, label, symbol],
          accumulator: action.result,
          input: String(action.result),
          unaryLabel: null,
          pendingOperator: action.operator,
          hasOperand: false,
          overwrite: true,
        }
      }
      if (state.pendingOperator !== null && !state.evaluated) {
        // Operator pressed twice in a row: the latest one wins.
        return {
          ...state,
          ...settled,
          expression: [...state.expression.slice(0, -1), symbol],
          pendingOperator: action.operator,
        }
      }
      return {
        ...state,
        ...settled,
        expression: [label, symbol],
        accumulator: Number(state.input),
        unaryLabel: null,
        pendingOperator: action.operator,
        hasOperand: false,
        overwrite: true,
        evaluated: false,
      }
    }

    case 'equalsApplied':
      return {
        ...state,
        ...settled,
        expression: [...state.expression, currentLabel(state)],
        input: String(action.result),
        unaryLabel: null,
        accumulator: null,
        pendingOperator: null,
        hasOperand: false,
        overwrite: true,
        evaluated: true,
      }

    case 'unaryApplied': {
      const label = currentLabel(state)
      return {
        ...state,
        ...settled,
        ...(state.evaluated ? { expression: [], evaluated: false } : {}),
        input: String(action.result),
        unaryLabel: action.operator === 'sqrt' ? `√${label}` : `${label}%`,
        hasOperand: true,
        overwrite: true,
      }
    }

    case 'requestStarted':
      return { ...state, loading: true, error: null }

    case 'requestFailed':
      return { ...state, loading: false, error: action.message }
  }
}
