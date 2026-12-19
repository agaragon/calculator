import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import { ExpressionApiError, type EvaluateFn } from './api/expressionClient'

function setup(evaluate: EvaluateFn = vi.fn<EvaluateFn>().mockResolvedValue(0)) {
  const user = userEvent.setup()
  render(<App evaluate={evaluate} />)
  const input = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Expression' })
  const key = (name: string) => user.click(screen.getByRole('button', { name }))
  return { user, input, key, evaluate }
}

describe('App', () => {
  it('renders the expression input, focused, and the keypad without ±', () => {
    const { input } = setup()

    expect(screen.getByText('Sezzle')).toBeInTheDocument()
    expect(input).toHaveFocus()
    expect(input).toHaveValue('')
    expect(screen.getAllByRole('button')).toHaveLength(23)
    expect(screen.queryByRole('button', { name: /sign/i })).not.toBeInTheDocument()
  })

  it('builds the expression from the keypad and evaluates only on "="', async () => {
    const { input, key, evaluate } = setup(vi.fn<EvaluateFn>().mockResolvedValue(362))

    for (const name of ['4', '2', '0', '0', 'Divide', '1', '2', 'Add', 'Square root', '1', '4', '4']) {
      await key(name)
    }
    expect(input).toHaveValue('4200÷12+√144')
    expect(input).toHaveFocus()
    expect(evaluate).not.toHaveBeenCalled()

    await key('Equals')

    expect(evaluate).toHaveBeenCalledExactlyOnceWith('4200÷12+√144')
    expect(input).toHaveValue('362')
    expect(screen.getByRole('button', { name: '4200÷12+√144' })).toBeInTheDocument()
  })

  it('keeps working from the result, and recalls the previous expression on click', async () => {
    const evaluate = vi.fn<EvaluateFn>().mockResolvedValueOnce(362).mockResolvedValueOnce(724)
    const { user, input, key } = setup(evaluate)

    await user.type(input, '4200/12+√144{Enter}')
    await user.type(input, '*2{Enter}')

    expect(evaluate).toHaveBeenLastCalledWith('362×2')
    expect(input).toHaveValue('724')

    await user.click(screen.getByRole('button', { name: '362×2' }))
    expect(input).toHaveValue('362×2')
    expect(input).toHaveFocus()

    await key('Equals')
    expect(evaluate).toHaveBeenLastCalledWith('362×2')
  })

  it('accepts typing, with ASCII operators converted, and evaluates on Enter', async () => {
    const { user, input, evaluate } = setup(vi.fn<EvaluateFn>().mockResolvedValue(20))

    await user.type(input, '(2+3)*4x')
    expect(input).toHaveValue('(2+3)×4')

    await user.keyboard('{Enter}')
    expect(evaluate).toHaveBeenCalledExactlyOnceWith('(2+3)×4')
    expect(input).toHaveValue('20')
  })

  it('stops accepting input at 60 characters', async () => {
    const { user, input } = setup()

    await user.paste('1+'.repeat(40))

    expect(input).toHaveValue('1+'.repeat(30))
    expect(input).toHaveAttribute('maxlength', '60')
  })

  it('pastes at the caret', async () => {
    const { user, input } = setup()

    await user.type(input, '1+')
    await user.paste('4200 / 12')

    expect(input).toHaveValue('1+4200 ÷ 12')
  })

  it('inserts keypad input where the caret is placed', async () => {
    const { user, input, key } = setup()

    await user.type(input, '12+3')
    input.setSelectionRange(2, 2)
    fireEvent.select(input)
    await key('Multiply')
    await key('4')

    expect(input).toHaveValue('12×4+3')
    expect(input.selectionStart).toBe(4)
  })

  it('deletes backward and forward', async () => {
    const { user, input, key } = setup()

    await user.type(input, '12345')
    await key('Backspace')
    expect(input).toHaveValue('1234')

    input.setSelectionRange(0, 0)
    fireEvent.select(input)
    await user.keyboard('{Delete}')
    expect(input).toHaveValue('234')
  })

  it('shows API errors and puts the caret at the problem', async () => {
    const evaluate = vi.fn<EvaluateFn>().mockRejectedValue(new ExpressionApiError('unexpected_token', 'unexpected "×"', 2))
    const { user, input } = setup(evaluate)

    await user.type(input, '4+×2{Enter}')

    expect(screen.getByRole('alert')).toHaveTextContent('Unexpected "×"')
    expect(input.selectionStart).toBe(2)

    await user.keyboard('{Delete}')
    expect(input).toHaveValue('4+2')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('clears everything with AC', async () => {
    const { user, input, key } = setup(vi.fn<EvaluateFn>().mockResolvedValue(2))

    await user.type(input, '1+1{Enter}')
    await key('All clear')

    expect(input).toHaveValue('')
  })

  it('cuts the selection to the clipboard', async () => {
    const { user, input } = setup()

    await user.type(input, '4200÷12')
    input.setSelectionRange(0, 4)
    fireEvent.select(input)
    const setData = vi.fn()
    fireEvent.cut(input, { clipboardData: { setData } })

    expect(input).toHaveValue('÷12')
    expect(setData).toHaveBeenCalledWith('text/plain', '4200')
  })

  it('maps other browser edits (like undo) onto the model', () => {
    const { input } = setup()

    fireEvent.change(input, { target: { value: '7*7' } })

    expect(input).toHaveValue('7×7')
  })

  it('disables the keypad while evaluating', async () => {
    const { user, input } = setup(() => new Promise(() => {}))

    await user.type(input, '9{Enter}')

    expect(screen.getByRole('button', { name: '7' })).toBeDisabled()
    expect(screen.getByRole('main')).toHaveAttribute('aria-busy', 'true')
  })
})
