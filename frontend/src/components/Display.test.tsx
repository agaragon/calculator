import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { CalculatorError } from '../calculator/state'
import { Expression } from '../expression/Expression'
import { Display } from './Display'

function renderDisplay({
  previous = null,
  error = null,
  onRecall = () => {},
}: { previous?: string | null; error?: CalculatorError | null; onRecall?: (previous: string) => void } = {}) {
  return render(
    <Display
      expression={new Expression('2')}
      previous={previous}
      error={error}
      onCommand={() => {}}
      onRecall={onRecall}
      inputRef={createRef()}
    />,
  )
}

describe('Display', () => {
  it('shows only the expression before anything is evaluated', () => {
    renderDisplay()
    expect(screen.getByRole('textbox', { name: 'Expression' })).toHaveValue('2')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('shows the previous expression as a button that recalls it', async () => {
    const onRecall = vi.fn()
    renderDisplay({ previous: '1+1', onRecall })

    await userEvent.click(screen.getByRole('button', { name: '1+1' }))

    expect(onRecall).toHaveBeenCalledExactlyOnceWith('1+1')
  })

  it('shows the error banner and marks the expression invalid when the error has a position', () => {
    renderDisplay({ error: { message: 'cannot divide by zero', position: 1 } })
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't calculateCannot divide by zero")
    expect(screen.getByRole('textbox', { name: 'Expression' })).toHaveAttribute('aria-invalid', 'true')
  })

  it('shows no banner without an error', () => {
    renderDisplay()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
