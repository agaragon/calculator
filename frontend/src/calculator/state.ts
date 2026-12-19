import { Expression, MAX_LENGTH } from '../expression/Expression'
import { resultText } from '../format'
import type { Command } from '../sources/commands'

export interface CalculatorError {
  message: string
  /** Character index of the problem in the expression, when known. */
  position?: number
}

export interface CalculatorState {
  /** What the user is editing. After an evaluation, it holds the result. */
  expression: Expression
  /** The last expression that evaluated successfully, shown above the current one. */
  previous: string | null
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
  previous: null,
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

    case 'evaluateSucceeded': {
      const text = resultText(action.result)
      if (text.length > MAX_LENGTH) {
        // Cutting digits off would show a wrong number, so keep the expression instead.
        return {
          ...state,
          loading: false,
          error: { message: `The result has more than ${MAX_LENGTH} digits, too many to show.` },
        }
      }
      // The result becomes the expression, so the user keeps working from it.
      return {
        loading: false,
        error: null,
        previous: state.expression.text,
        expression: new Expression().insert(text),
      }
    }

    case 'evaluateFailed': {
      const { position } = action.error
      const expression = position === undefined ? state.expression : state.expression.select(position)
      return { ...state, loading: false, error: action.error, expression }
    }

    default: {
      if (state.loading) return state

      const expression = edit(state.expression, action)
      if (expression === state.expression) return state
      if (expression.text === state.expression.text) {
        // Only the caret or selection moved: the error still applies.
        return { ...state, expression }
      }
      return { ...state, expression, error: null }
    }
  }
}
