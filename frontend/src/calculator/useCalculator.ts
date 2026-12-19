import { useCallback, useReducer } from 'react'
import type { CalculateFn, Operation } from '../api/calculatorClient'
import {
  calculatorReducer,
  initialState,
  pendingCalculation,
  selectDisplay,
  type BinaryOperator,
  type CalculatorAction,
  type InputAction,
  type UnaryOperator,
} from './state'

/** Everything a key on the keypad can do. */
export type KeyAction =
  | InputAction
  | { type: 'binary'; operator: BinaryOperator }
  | { type: 'unary'; operator: UnaryOperator }
  | { type: 'equals' }

/**
 * Connects the pure calculator state machine to the backend. Input keys update
 * state locally; operator, "=", √ and % keys call `calculate` and apply the
 * result, or surface the error.
 */
export function useCalculator(calculate: CalculateFn) {
  const [state, dispatch] = useReducer(calculatorReducer, initialState)

  const run = useCallback(
    async (operation: Operation, operands: number[], toAction: (result: number) => CalculatorAction) => {
      dispatch({ type: 'requestStarted' })
      try {
        dispatch(toAction(await calculate(operation, operands)))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Something went wrong.'
        dispatch({ type: 'requestFailed', message })
      }
    },
    [calculate],
  )

  const press = useCallback(
    (key: KeyAction) => {
      if (state.loading) return

      switch (key.type) {
        case 'binary': {
          const pending = pendingCalculation(state)
          if (pending === null) {
            dispatch({ type: 'binaryApplied', operator: key.operator })
          } else {
            void run(pending.operation, pending.operands, (result) => ({
              type: 'binaryApplied',
              operator: key.operator,
              result,
            }))
          }
          return
        }
        case 'equals': {
          const pending = pendingCalculation(state)
          if (pending !== null) {
            void run(pending.operation, pending.operands, (result) => ({ type: 'equalsApplied', result }))
          }
          return
        }
        case 'unary':
          void run(key.operator, [Number(state.input)], (result) => ({
            type: 'unaryApplied',
            operator: key.operator,
            result,
          }))
          return
        default:
          dispatch(key)
      }
    },
    [state, run],
  )

  return { ...selectDisplay(state), loading: state.loading, error: state.error, press }
}
