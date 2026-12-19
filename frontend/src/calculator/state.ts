import { Expression } from '../expression/Expression'
import type { Command } from '../sources/commands'

export interface CalculatorError {
  message: string
  /** Character index of the problem in the expression, when known. */
  position?: number
}

export interface CalculatorState {
  expression: Expression
  /** Value of the last evaluation; cleared when the expression changes. */
  result: number | null
  error: CalculatorError | null
  loading: boolean
}

export type CalculatorAction =
  | Exclude<Command, { type: 'evaluate' }>
  | { type: 'evaluateStarted' }
  | { type: 'evaluateSucceeded'; result: number }
  | { type: 'evaluateFailed'; error: CalculatorError }

export const initialState: CalculatorState = {
  expression: new Expression(),
  result: null,
  error: null,
  loading: false,
}

function edit(expression: Expression, action: CalculatorAction): Expression {
  switch (action.type) {
    case 'insert':
      return expression.insert(action.text)
    case 'remove':
      return expression.remove(action.direction)
    case 'select':
      return expression.select(action.start, action.end)
    case 'clear':
      return expression.clear()
    default:
      return expression
  }
}

export function calculatorReducer(state: CalculatorState, action: CalculatorAction): CalculatorState {
  switch (action.type) {
    case 'evaluateStarted':
      return { ...state, loading: true, error: null }

    case 'evaluateSucceeded':
      return { ...state, loading: false, result: action.result, error: null }

    case 'evaluateFailed': {
      const { position } = action.error
      const expression = position === undefined ? state.expression : state.expression.select(position)
      return { ...state, loading: false, result: null, error: action.error, expression }
    }

    default: {
      if (state.loading) return state

      const expression = edit(state.expression, action)
      if (expression === state.expression) return state
      if (expression.text === state.expression.text) {
        // Only the caret or selection moved: the result and error still apply.
        return { ...state, expression }
      }
      return { ...state, expression, result: null, error: null }
    }
  }
}
