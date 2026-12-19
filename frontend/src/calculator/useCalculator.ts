import { useCallback, useReducer } from 'react'
import type { EvaluateFn } from '../api/expressionClient'
import { ExpressionApiError } from '../api/expressionClient'
import type { Command } from '../sources/commands'
import { calculatorReducer, initialState } from './state'

/**
 * Applies commands from every source to the expression. Edits stay local;
 * only the `evaluate` command calls the backend.
 */
export function useCalculator(evaluate: EvaluateFn) {
  const [state, dispatch] = useReducer(calculatorReducer, initialState)
  const { expression, loading } = state

  const apply = useCallback(
    async (command: Command) => {
      if (command.type !== 'evaluate') {
        dispatch(command)
        return
      }
      if (loading) return

      dispatch({ type: 'evaluateStarted' })
      try {
        dispatch({ type: 'evaluateSucceeded', result: await evaluate(expression.text) })
      } catch (error) {
        dispatch({
          type: 'evaluateFailed',
          error:
            error instanceof ExpressionApiError
              ? { message: error.message, position: error.position }
              : { message: error instanceof Error ? error.message : 'Something went wrong.' },
        })
      }
    },
    [evaluate, expression, loading],
  )

  return { ...state, apply }
}
