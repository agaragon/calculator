import type { RefObject } from 'react'
import type { CalculatorError } from '../calculator/state'
import type { Expression } from '../expression/Expression'
import type { Command } from '../sources/commands'
import { ExpressionInput } from './ExpressionInput'
import { StatusBanner } from './StatusBanner'

interface DisplayProps {
  expression: Expression
  previous: string | null
  error: CalculatorError | null
  onCommand: (command: Command) => void
  /** Replaces the current expression with the previous one. */
  onRecall: (previous: string) => void
  inputRef: RefObject<HTMLTextAreaElement | null>
}

export function Display({ expression, previous, error, onCommand, onRecall, inputRef }: DisplayProps) {
  return (
    <section className="display" aria-label="Calculator display">
      <div className="display__screen">
        {previous !== null && (
          <button
            type="button"
            className="display__previous"
            title="Use this expression again"
            // Keep focus, and the caret, in the expression.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onRecall(previous)}
          >
            {previous}
          </button>
        )}
        <ExpressionInput
          expression={expression}
          onCommand={onCommand}
          inputRef={inputRef}
          invalid={error?.position !== undefined}
        />
      </div>
      {error !== null && <StatusBanner message={error.message} />}
    </section>
  )
}
