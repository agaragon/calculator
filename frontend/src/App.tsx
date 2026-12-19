import { useRef } from 'react'
import { createExpressionClient, type EvaluateFn } from './api/expressionClient'
import { useCalculator } from './calculator/useCalculator'
import { Display } from './components/Display'
import { Header } from './components/Header'
import { Keypad } from './components/Keypad'
import type { Command } from './sources/commands'

const defaultClient = createExpressionClient()

interface AppProps {
  /** Injected in tests; defaults to the real backend client. */
  evaluate?: EvaluateFn
}

export default function App({ evaluate = defaultClient }: AppProps) {
  const { expression, result, error, loading, apply } = useCalculator(evaluate)
  const inputRef = useRef<HTMLInputElement>(null)

  const onKeypad = (command: Command) => {
    void apply(command)
    inputRef.current?.focus()
  }

  return (
    <main className="calculator" aria-busy={loading}>
      <Header />
      <Display expression={expression} result={result} error={error} onCommand={apply} inputRef={inputRef} />
      <Keypad onCommand={onKeypad} disabled={loading} />
    </main>
  )
}
