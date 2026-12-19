import { describe, expect, it } from 'vitest'
import {
  calculatorReducer,
  initialState,
  MAX_DIGITS,
  pendingCalculation,
  selectDisplay,
  type CalculatorAction,
  type CalculatorState,
} from './state'

function apply(...actions: CalculatorAction[]): CalculatorState {
  return actions.reduce(calculatorReducer, initialState)
}

function typed(text: string): CalculatorAction[] {
  return [...text].map((ch) => (ch === '.' ? { type: 'decimal' } : { type: 'digit', digit: ch }))
}

describe('number entry', () => {
  it('replaces the leading zero and appends digits', () => {
    expect(apply(...typed('042')).input).toBe('42')
  })

  it('allows only one decimal point', () => {
    expect(apply(...typed('1.2.3')).input).toBe('1.23')
  })

  it('starts a decimal with a leading zero', () => {
    expect(apply({ type: 'decimal' }).input).toBe('0.')
  })

  it(`stops at ${MAX_DIGITS} digits`, () => {
    expect(apply(...typed('1234567890123456789')).input).toBe('123456789012345')
  })

  it('deletes the last character and falls back to zero', () => {
    expect(apply(...typed('12'), { type: 'backspace' }).input).toBe('1')
    expect(apply(...typed('7'), { type: 'backspace' }).input).toBe('0')
    expect(apply(...typed('7'), { type: 'toggleSign' }, { type: 'backspace' }).input).toBe('0')
  })

  it('toggles the sign', () => {
    const negative = apply(...typed('5'), { type: 'toggleSign' })
    expect(negative.input).toBe('-5')
    expect(calculatorReducer(negative, { type: 'toggleSign' }).input).toBe('5')
  })

  it('typing after -0 keeps the sign', () => {
    expect(apply({ type: 'toggleSign' }, ...typed('3')).input).toBe('-3')
  })

  it('clears everything', () => {
    expect(apply(...typed('5'), { type: 'binaryApplied', operator: 'add' }, { type: 'clear' })).toEqual(initialState)
  })
})

describe('operators', () => {
  it('records the first operand and operator', () => {
    const state = apply(...typed('4200'), { type: 'binaryApplied', operator: 'divide' })

    expect(state.accumulator).toBe(4200)
    expect(state.pendingOperator).toBe('divide')
    expect(selectDisplay(state)).toEqual({ expression: '4,200 ÷', value: '4,200' })
    expect(pendingCalculation(state)).toBeNull()
  })

  it('needs a calculation once the second operand is typed', () => {
    const state = apply(...typed('4200'), { type: 'binaryApplied', operator: 'divide' }, ...typed('12'))

    expect(pendingCalculation(state)).toEqual({ operation: 'divide', operands: [4200, 12] })
  })

  it('chains operations left to right using the computed result', () => {
    const state = apply(
      ...typed('4200'),
      { type: 'binaryApplied', operator: 'divide' },
      ...typed('12'),
      { type: 'binaryApplied', operator: 'add', result: 350 },
    )

    expect(state.accumulator).toBe(350)
    expect(state.pendingOperator).toBe('add')
    expect(selectDisplay(state)).toEqual({ expression: '4,200 ÷ 12 +', value: '350' })
  })

  it('replaces the operator when two are pressed in a row', () => {
    const state = apply(
      ...typed('5'),
      { type: 'binaryApplied', operator: 'add' },
      { type: 'binaryApplied', operator: 'multiply' },
    )

    expect(state.pendingOperator).toBe('multiply')
    expect(selectDisplay(state).expression).toBe('5 ×')
  })

  it('ignores a chained operator that arrives without its result', () => {
    const before = apply(...typed('5'), { type: 'binaryApplied', operator: 'add' }, ...typed('3'))
    expect(calculatorReducer(before, { type: 'binaryApplied', operator: 'add' })).toBe(before)
  })

  it('starts a negative operand when ± follows an operator', () => {
    const state = apply(...typed('5'), { type: 'binaryApplied', operator: 'multiply' }, { type: 'toggleSign' }, ...typed('3'))

    expect(pendingCalculation(state)).toEqual({ operation: 'multiply', operands: [5, -3] })
  })
})

describe('unary operations', () => {
  it('labels square roots in the expression', () => {
    const state = apply(
      ...typed('12'),
      { type: 'binaryApplied', operator: 'add' },
      ...typed('144'),
      { type: 'unaryApplied', operator: 'sqrt', result: 12 },
      { type: 'equalsApplied', result: 24 },
    )

    expect(selectDisplay(state)).toEqual({ expression: '12 + √144', value: '24' })
  })

  it('labels percentages in the expression', () => {
    const state = apply(...typed('50'), { type: 'unaryApplied', operator: 'percentage', result: 0.5 })

    expect(state.unaryLabel).toBe('50%')
    expect(selectDisplay(state).value).toBe('0.5')
  })

  it('the unary result counts as the pending operand', () => {
    const state = apply(
      ...typed('12'),
      { type: 'binaryApplied', operator: 'add' },
      ...typed('144'),
      { type: 'unaryApplied', operator: 'sqrt', result: 12 },
    )

    expect(pendingCalculation(state)).toEqual({ operation: 'add', operands: [12, 12] })
  })

  it('applies to a finished result as a new calculation', () => {
    const done = apply(...typed('8'), { type: 'binaryApplied', operator: 'add' }, ...typed('8'), { type: 'equalsApplied', result: 16 })
    const state = calculatorReducer(done, { type: 'unaryApplied', operator: 'sqrt', result: 4 })

    expect(state.expression).toEqual([])
    expect(state.unaryLabel).toBe('√16')
  })
})

describe('after equals', () => {
  const done = apply(...typed('2'), { type: 'binaryApplied', operator: 'power' }, ...typed('10'), {
    type: 'equalsApplied',
    result: 1024,
  })

  it('shows the full expression and the result', () => {
    expect(selectDisplay(done)).toEqual({ expression: '2 ^ 10', value: '1,024' })
    expect(pendingCalculation(done)).toBeNull()
  })

  it('a digit starts a new calculation', () => {
    const state = calculatorReducer(done, { type: 'digit', digit: '7' })
    expect(selectDisplay(state)).toEqual({ expression: '', value: '7' })
  })

  it('a decimal starts a new calculation', () => {
    expect(calculatorReducer(done, { type: 'decimal' }).input).toBe('0.')
  })

  it('an operator continues from the result', () => {
    const state = calculatorReducer(done, { type: 'binaryApplied', operator: 'subtract' })
    expect(state.accumulator).toBe(1024)
    expect(selectDisplay(state).expression).toBe('1,024 −')
  })

  it('backspace does not edit the result', () => {
    expect(calculatorReducer(done, { type: 'backspace' }).input).toBe('1024')
  })

  it('± negates the result and starts a new calculation', () => {
    const state = calculatorReducer(done, { type: 'toggleSign' })
    expect(selectDisplay(state)).toEqual({ expression: '', value: '-1,024' })
  })
})

describe('requests', () => {
  it('tracks loading and errors, and the next action clears the error', () => {
    const loading = apply(...typed('1'), { type: 'requestStarted' })
    expect(loading.loading).toBe(true)

    const failed = calculatorReducer(loading, { type: 'requestFailed', message: 'cannot divide by zero' })
    expect(failed).toMatchObject({ loading: false, error: 'cannot divide by zero', input: '1' })

    expect(calculatorReducer(failed, { type: 'backspace' }).error).toBeNull()
  })
})
