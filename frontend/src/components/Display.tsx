import type { RefObject } from 'react'
import type { CalculatorError } from '../calculator/state'
import type { Expression } from '../expression/Expression'
import { formatNumber } from '../format'
import type { Command } from '../sources/commands'
import { ExpressionInput } from './ExpressionInput'
import { StatusBanner } from './StatusBanner'

interface DisplayProps {
  expression: Expression
  result: number | null
  error: CalculatorError | null
  onCommand: (command: Command) => void
  inputRef: RefObject<HTMLInputElement | null>
}

/** Shrinks long numbers so they fit on one line. */
function valueSize(value: string): string {
  if (value.length <= 7) return 'display__value--lg'
  if (value.length <= 11) return 'display__value--md'
  return 'display__value--sm'
}

export function Display({ expression, result, error, onCommand, inputRef }: DisplayProps) {
  const value = result === null ? '' : formatNumber(result)

  return (
    <section className="display" aria-label="Calculator display">
      <div className="display__screen">
        <ExpressionInput
          expression={expression}
          onCommand={onCommand}
          inputRef={inputRef}
          invalid={error?.position !== undefined}
          muted={result !== null}
        />
        <output className={`display__value ${valueSize(value)}`} aria-live="polite" data-testid="result">
          {value}
        </output>
      </div>
      {error !== null && <StatusBanner message={error.message} />}
    </section>
  )
}
