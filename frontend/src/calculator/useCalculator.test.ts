import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ExpressionApiError, type EvaluateFn } from '../api/expressionClient'
import type { Command } from '../sources/commands'
import { useCalculator } from './useCalculator'

function setup(evaluate: EvaluateFn) {
  const hook = renderHook(() => useCalculator(evaluate))
  const apply = async (...commands: Command[]) => {
    for (const command of commands) {
      await act(async () => hook.result.current.apply(command))
    }
  }
  return { hook, apply }
}

describe('useCalculator', () => {
  it('only calls the backend on evaluate, with the whole expression', async () => {
    const evaluate = vi.fn<EvaluateFn>().mockResolvedValue(362)
    const { hook, apply } = setup(evaluate)

    await apply({ type: 'insert', text: '4200÷12+√144' }, { type: 'select', start: 0, end: 0 }, { type: 'remove', direction: 'forward' }, { type: 'insert', text: '4' })
    expect(evaluate).not.toHaveBeenCalled()

    await apply({ type: 'evaluate' })

    expect(evaluate).toHaveBeenCalledExactlyOnceWith('4200÷12+√144')
    expect(hook.result.current.expression.text).toBe('362')
    expect(hook.result.current.previous).toBe('4200÷12+√144')
  })

  it('reports API errors with their position', async () => {
    const evaluate = vi.fn<EvaluateFn>().mockRejectedValue(new ExpressionApiError('unexpected_token', 'unexpected "×"', 4))
    const { hook, apply } = setup(evaluate)

    await apply({ type: 'insert', text: '4 + × 2' }, { type: 'evaluate' })

    expect(hook.result.current.error).toEqual({ message: 'unexpected "×"', position: 4 })
    expect(hook.result.current.expression.selection.start).toBe(4)
  })

  it('reports other failures without a position', async () => {
    const { hook, apply } = setup(() => Promise.reject(new Error('boom')))
    await apply({ type: 'insert', text: '1' }, { type: 'evaluate' })
    expect(hook.result.current.error).toEqual({ message: 'boom' })
  })

  it('uses a generic message for non-Error failures', async () => {
    const { hook, apply } = setup(() => Promise.reject('boom'))
    await apply({ type: 'insert', text: '1' }, { type: 'evaluate' })
    expect(hook.result.current.error).toEqual({ message: 'Something went wrong.' })
  })

  it('ignores a second evaluate while one is in flight', async () => {
    let resolve!: (value: number) => void
    const evaluate = vi.fn<EvaluateFn>(() => new Promise((r) => (resolve = r)))
    const { hook, apply } = setup(evaluate)

    await apply({ type: 'insert', text: '1+1' })
    // Not awaited: the first evaluation stays in flight until resolve() is called.
    act(() => void hook.result.current.apply({ type: 'evaluate' }))
    act(() => void hook.result.current.apply({ type: 'evaluate' }))
    expect(evaluate).toHaveBeenCalledTimes(1)
    expect(hook.result.current.loading).toBe(true)

    await act(async () => resolve(2))
    expect(hook.result.current).toMatchObject({ loading: false, previous: '1+1' })
    expect(hook.result.current.expression.text).toBe('2')
  })
})
