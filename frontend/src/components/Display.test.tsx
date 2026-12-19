import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Display } from './Display'

describe('Display', () => {
  it.each([
    ['362', 'display__value--lg'],
    ['123,456,789', 'display__value--md'],
    ['123,456,789,012', 'display__value--sm'],
  ])('sizes %s with %s', (value, className) => {
    render(<Display expression="" value={value} error={null} />)
    expect(screen.getByTestId('value')).toHaveClass(className)
  })

  it('shows the error banner only when there is an error', () => {
    const { rerender } = render(<Display expression="1 ÷" value="0" error={null} />)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    rerender(<Display expression="1 ÷" value="0" error="cannot divide by zero" />)
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't calculateCannot divide by zero")
  })
})
