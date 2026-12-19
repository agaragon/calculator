import { describe, expect, it } from 'vitest'
import { Expression } from '../expression/Expression'
import { Selection } from '../expression/Selection'
import { calculatorReducer, initialState, type CalculatorAction, type CalculatorState } from './state'

function apply(...actions: CalculatorAction[]): CalculatorState {
  return actions.reduce(calculatorReducer, initialState)
}

const insert = (text: string): CalculatorAction => ({ type: 'insert', text })

describe('calculatorReducer', () => {
  it('applies edits to the expression', () => {
    const state = apply(insert('12+3'), { type: 'select', start: 2, end: 2 }, insert('×4'), {
      type: 'remove',
      direction: 'forward',
    })
    expect(state.expression.text).toBe('12×43')
  })

  it('clears the expression, result and error', () => {
    const state = apply(insert('1+1'), { type: 'evaluateSucceeded', result: 2 }, { type: 'clear' })
    expect(state).toEqual({ ...initialState, expression: new Expression() })
  })

  it('stores the result and keeps the expression', () => {
    const state = apply(insert('1+1'), { type: 'evaluateStarted' }, { type: 'evaluateSucceeded', result: 2 })
    expect(state).toMatchObject({ result: 2, loading: false, error: null })
    expect(state.expression.text).toBe('1+1')
  })

  it('changing the text discards the result and the error', () => {
    const evaluated = apply(insert('1+1'), { type: 'evaluateSucceeded', result: 2 })
    expect(calculatorReducer(evaluated, insert('0')).result).toBeNull()

    const failed = apply(insert('1÷0'), { type: 'evaluateFailed', error: { message: 'cannot divide by zero' } })
    expect(calculatorReducer(failed, { type: 'remove', direction: 'backward' }).error).toBeNull()
  })

  it('moving the caret keeps the result', () => {
    const evaluated = apply(insert('1+1'), { type: 'evaluateSucceeded', result: 2 })
    const moved = calculatorReducer(evaluated, { type: 'select', start: 0, end: 0 })
    expect(moved.result).toBe(2)
    expect(moved.expression.selection).toEqual(Selection.caret(0))
  })

  it('returns the same state for edits that change nothing', () => {
    const state = apply(insert('12'))
    expect(calculatorReducer(state, insert('abc'))).toBe(state)
    expect(calculatorReducer(state, { type: 'remove', direction: 'forward' })).toBe(state)
  })

  it('moves the caret to the error position', () => {
    const state = apply(insert('4 + × 2'), { type: 'evaluateStarted' }, {
      type: 'evaluateFailed',
      error: { message: 'unexpected "×"', position: 4 },
    })
    expect(state).toMatchObject({ loading: false, result: null, error: { position: 4 } })
    expect(state.expression.selection).toEqual(Selection.caret(4))
  })

  it('keeps the caret when the error has no position', () => {
    const state = apply(insert('12'), { type: 'evaluateFailed', error: { message: "Couldn't reach the server." } })
    expect(state.expression.selection).toEqual(Selection.caret(2))
  })

  it('ignores edits while evaluating', () => {
    const loading = apply(insert('12'), { type: 'evaluateStarted' })
    expect(calculatorReducer(loading, insert('3'))).toBe(loading)
  })
})
