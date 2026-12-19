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

  it('clears the expression and the error, keeping the previous expression', () => {
    const state = apply(
      insert('1+1'),
      { type: 'evaluateSucceeded', result: 2 },
      { type: 'evaluateFailed', error: { message: 'boom' } },
      { type: 'clear' },
    )
    expect(state).toEqual({ ...initialState, previous: '1+1', expression: new Expression() })
  })

  it('replaces the expression with the result and keeps the evaluated one as previous', () => {
    const state = apply(insert('1+1'), { type: 'evaluateStarted' }, { type: 'evaluateSucceeded', result: 2 })
    expect(state).toMatchObject({ previous: '1+1', loading: false, error: null })
    expect(state.expression.text).toBe('2')
    expect(state.expression.selection).toEqual(Selection.caret(1))
  })

  it('writes negative and fractional results as editable expression text', () => {
    expect(apply(insert('1-3'), { type: 'evaluateSucceeded', result: -2 }).expression.text).toBe('−2')
    expect(apply(insert('.1+.2'), { type: 'evaluateSucceeded', result: 0.1 + 0.2 }).expression.text).toBe('0.3')
  })

  it('keeps the expression and reports an error when the result is too long to become the expression', () => {
    const state = apply(insert('10^100'), { type: 'evaluateStarted' }, { type: 'evaluateSucceeded', result: 1e100 })
    expect(state).toMatchObject({ loading: false, previous: null })
    expect(state.expression.text).toBe('10^100')
    expect(state.error?.message).toMatch(/more than 60 digits/)
  })

  it('keeps editing from the result', () => {
    const state = apply(insert('1+1'), { type: 'evaluateSucceeded', result: 2 }, insert('×5'))
    expect(state.expression.text).toBe('2×5')
    expect(state.previous).toBe('1+1')
  })

  it('changing the text discards the error', () => {
    const failed = apply(insert('1÷0'), { type: 'evaluateFailed', error: { message: 'cannot divide by zero' } })
    expect(calculatorReducer(failed, { type: 'remove', direction: 'backward' }).error).toBeNull()
  })

  it('moving the caret keeps the error', () => {
    const failed = apply(insert('1÷0'), { type: 'evaluateFailed', error: { message: 'cannot divide by zero' } })
    const moved = calculatorReducer(failed, { type: 'select', start: 0, end: 0 })
    expect(moved.error).not.toBeNull()
    expect(moved.expression.selection).toEqual(Selection.caret(0))
  })

  it('keeps the expression and the previous one when evaluation fails', () => {
    const state = apply(insert('1+1'), { type: 'evaluateSucceeded', result: 2 }, insert('÷0'), {
      type: 'evaluateFailed',
      error: { message: 'cannot divide by zero', position: 1 },
    })
    expect(state.expression.text).toBe('2÷0')
    expect(state.previous).toBe('1+1')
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
    expect(state).toMatchObject({ loading: false, error: { position: 4 } })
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
