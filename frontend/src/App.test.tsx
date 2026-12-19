import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import { CalculatorApiError, type CalculateFn } from './api/calculatorClient'

const KEY_NAMES: Record<string, string> = {
  '÷': 'Divide',
  '×': 'Multiply',
  '−': 'Subtract',
  '+': 'Add',
  '=': 'Equals',
  '√': 'Square root',
  '%': 'Percentage',
  '^': 'Power',
  '.': 'Decimal point',
  '⌫': 'Backspace',
  '±': 'Toggle sign',
  AC: 'All clear',
}

async function pressKeys(keys: string) {
  const user = userEvent.setup()
  for (const key of keys.split(' ')) {
    for (const name of /^\d+$/.test(key) ? [...key] : [KEY_NAMES[key]]) {
      await user.click(screen.getByRole('button', { name }))
    }
  }
}

describe('App', () => {
  it('renders the display and keypad', () => {
    render(<App calculate={vi.fn()} />)

    expect(screen.getByText('Sezzle')).toBeInTheDocument()
    expect(screen.getByTestId('value')).toHaveTextContent('0')
    expect(screen.getAllByRole('button')).toHaveLength(22)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('calculates through the backend client and shows the expression', async () => {
    const calculate = vi.fn<CalculateFn>(async (op, [a, b]) => (op === 'divide' ? a / b : op === 'sqrt' ? 12 : a + b))
    render(<App calculate={calculate} />)

    await pressKeys('4200 ÷ 12 + 144 √ =')

    expect(screen.getByTestId('expression')).toHaveTextContent('4,200 ÷ 12 + √144')
    expect(screen.getByTestId('value')).toHaveTextContent('362')
  })

  it('shows API errors in the banner until the next key press', async () => {
    const calculate = vi.fn<CalculateFn>().mockRejectedValue(
      new CalculatorApiError('division_by_zero', 'cannot divide by zero'),
    )
    render(<App calculate={calculate} />)

    await pressKeys('1 ÷ 0 =')

    expect(screen.getByRole('alert')).toHaveTextContent('Cannot divide by zero')

    await pressKeys('AC')

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByTestId('value')).toHaveTextContent('0')
  })

  it('disables the keypad while a calculation is in flight', async () => {
    render(<App calculate={() => new Promise(() => {})} />)

    await pressKeys('9 √')

    expect(screen.getByRole('button', { name: '7' })).toBeDisabled()
    expect(screen.getByRole('main')).toHaveAttribute('aria-busy', 'true')
  })
})
