import { StatusBanner } from './StatusBanner'

interface DisplayProps {
  expression: string
  value: string
  error: string | null
}

/** Shrinks long numbers so they fit on one line. */
function valueSize(value: string): string {
  if (value.length <= 7) return 'display__value--lg'
  if (value.length <= 11) return 'display__value--md'
  return 'display__value--sm'
}

export function Display({ expression, value, error }: DisplayProps) {
  return (
    <section className="display" aria-label="Calculator display">
      <div className="display__screen">
        <p className="display__expression" data-testid="expression">
          {expression}
        </p>
        <output className={`display__value ${valueSize(value)}`} aria-live="polite" data-testid="value">
          {value}
        </output>
      </div>
      {error !== null && <StatusBanner message={error} />}
    </section>
  )
}
