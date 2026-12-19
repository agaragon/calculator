import { render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { describe, expect, it } from 'vitest'
import type { CalculatorError } from '../calculator/state'
import { Expression } from '../expression/Expression'
import { Display } from './Display'

function renderDisplay(result: number | null, error: CalculatorError | null = null) {
  return render(
    <Display
      expression={new Expression('1+1')}
      result={result}
      error={error}
      onCommand={() => {}}
      inputRef={createRef()}
    />,
  )
}

describe('Display', () => {
  it.each([
    [362, '362', 'display__value--lg'],
    [123456789, '123,456,789', 'display__value--md'],
    [123456789012, '123,456,789,012', 'display__value--sm'],
  ])('formats %s as %s with %s', (result, text, className) => {
    renderDisplay(result)
    expect(screen.getByTestId('result')).toHaveTextContent(text)
    expect(screen.getByTestId('result')).toHaveClass(className)
  })

  it('shows no result before evaluating and keeps the expression prominent', () => {
    renderDisplay(null)
    expect(screen.getByTestId('result')).toBeEmptyDOMElement()
    expect(screen.getByRole('textbox', { name: 'Expression' })).not.toHaveClass('display__expression--muted')
  })

  it('mutes the expression once there is a result', () => {
    renderDisplay(2)
    expect(screen.getByRole('textbox', { name: 'Expression' })).toHaveClass('display__expression--muted')
  })

  it('shows the error banner and marks the expression invalid when the error has a position', () => {
    renderDisplay(null, { message: 'cannot divide by zero', position: 1 })
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't calculateCannot divide by zero")
    expect(screen.getByRole('textbox', { name: 'Expression' })).toHaveAttribute('aria-invalid', 'true')
  })

  it('shows no banner without an error', () => {
    renderDisplay(null)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
