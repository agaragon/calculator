import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CalculatorApiError, type CalculateFn } from '../api/calculatorClient'
import { useCalculator, type KeyAction } from './useCalculator'

/** A stand-in backend that computes locally. */
const fakeCalculate: CalculateFn = async (operation, [a, b]) => {
  switch (operation) {
    case 'add':
      return a + b
    case 'subtract':
      return a - b
    case 'multiply':
      return a * b
    case 'divide':
      if (b === 0) throw new CalculatorApiError('division_by_zero', 'cannot divide by zero')
      return a / b
    case 'power':
      return a ** b
    case 'sqrt':
      return Math.sqrt(a)
    case 'percentage':
      return a / 100
  }
}

function setup(calculate: CalculateFn = fakeCalculate) {
  const hook = renderHook(() => useCalculator(calculate))
  const press = async (...keys: KeyAction[]) => {
    for (const key of keys) {
      await act(async () => hook.result.current.press(key))
    }
  }
  return { hook, press }
}

const digits = (text: string): KeyAction[] => [...text].map((digit) => ({ type: 'digit', digit }))

describe('useCalculator', () => {
  it('evaluates the mockup example: 4,200 ÷ 12 + √144 = 362', async () => {
    const calculate = vi.fn(fakeCalculate)
    const { hook, press } = setup(calculate)

    await press(
      ...digits('4200'),
      { type: 'binary', operator: 'divide' },
      ...digits('12'),
      { type: 'binary', operator: 'add' },
      ...digits('144'),
      { type: 'unary', operator: 'sqrt' },
      { type: 'equals' },
    )

    expect(hook.result.current.expression).toBe('4,200 ÷ 12 + √144')
    expect(hook.result.current.value).toBe('362')
    expect(calculate.mock.calls).toEqual([
      ['divide', [4200, 12]],
      ['sqrt', [144]],
      ['add', [350, 12]],
    ])
  })

  it('does not call the backend for input keys or a first operator', async () => {
    const calculate = vi.fn(fakeCalculate)
    const { press } = setup(calculate)

    await press(...digits('12'), { type: 'decimal' }, { type: 'backspace' }, { type: 'toggleSign' }, {
      type: 'binary',
      operator: 'add',
    })

    expect(calculate).not.toHaveBeenCalled()
  })

  it('ignores "=" when nothing is pending', async () => {
    const calculate = vi.fn(fakeCalculate)
    const { hook, press } = setup(calculate)

    await press(...digits('5'), { type: 'equals' })

    expect(calculate).not.toHaveBeenCalled()
    expect(hook.result.current.value).toBe('5')
  })

  it('surfaces backend errors and keeps the input so it can be fixed', async () => {
    const { hook, press } = setup()

    await press(...digits('1'), { type: 'binary', operator: 'divide' }, ...digits('0'), { type: 'equals' })

    expect(hook.result.current.error).toBe('cannot divide by zero')
    expect(hook.result.current.expression).toBe('1 ÷')

    await press({ type: 'backspace' }, ...digits('4'), { type: 'equals' })

    expect(hook.result.current.error).toBeNull()
    expect(hook.result.current.value).toBe('0.25')
  })

  it('uses a generic message for non-Error failures', async () => {
    const { hook, press } = setup(() => Promise.reject('boom'))

    await press(...digits('9'), { type: 'unary', operator: 'sqrt' })

    expect(hook.result.current.error).toBe('Something went wrong.')
  })

  it('ignores key presses while a request is in flight', async () => {
    let resolve!: (value: number) => void
    const calculate = vi.fn<CalculateFn>(() => new Promise((r) => (resolve = r)))
    const { hook, press } = setup(calculate)

    await press(...digits('16'), { type: 'unary', operator: 'sqrt' })
    expect(hook.result.current.loading).toBe(true)

    await press(...digits('9'))
    expect(hook.result.current.value).toBe('16')

    await act(async () => resolve(4))
    expect(hook.result.current.loading).toBe(false)
    expect(hook.result.current.value).toBe('4')
  })
})
