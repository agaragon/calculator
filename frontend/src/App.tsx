import { useRef } from 'react'
import { createExpressionClient, type EvaluateFn } from './api/expressionClient'
import { useCalculator } from './calculator/useCalculator'
import { Display } from './components/Display'
import { Header } from './components/Header'
import { Keypad } from './components/Keypad'
import type { Command } from './sources/commands'
import { recallCommands } from './sources/history'

const defaultClient = createExpressionClient()

interface AppProps {
  /** Injected in tests; defaults to the real backend client. */
  evaluate?: EvaluateFn
}

export default function App({ evaluate = defaultClient }: AppProps) {
  const { expression, previous, error, loading, apply } = useCalculator(evaluate)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const onKeypad = (command: Command) => {
    void apply(command)
    inputRef.current?.focus()
  }

  const onRecall = (text: string) => recallCommands(expression, text).forEach(onKeypad)

  return (
    <main className="calculator" aria-busy={loading}>
      <Header />
      <Display
        expression={expression}
        previous={previous}
        error={error}
        onCommand={apply}
        onRecall={onRecall}
        inputRef={inputRef}
      />
      <Keypad onCommand={onKeypad} disabled={loading} />
    </main>
  )
}
