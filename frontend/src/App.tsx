import { createCalculatorClient, type CalculateFn } from './api/calculatorClient'
import { useCalculator } from './calculator/useCalculator'
import { Display } from './components/Display'
import { Header } from './components/Header'
import { Keypad } from './components/Keypad'

const defaultClient = createCalculatorClient()

interface AppProps {
  /** Injected in tests; defaults to the real backend client. */
  calculate?: CalculateFn
}

export default function App({ calculate = defaultClient }: AppProps) {
  const { expression, value, error, loading, press } = useCalculator(calculate)

  return (
    <main className="calculator" aria-busy={loading}>
      <Header />
      <Display expression={expression} value={value} error={error} />
      <Keypad onPress={press} disabled={loading} />
    </main>
  )
}
