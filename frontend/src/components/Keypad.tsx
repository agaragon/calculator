import type { KeyAction } from '../calculator/useCalculator'

type Variant = 'function' | 'digit' | 'operator'

interface KeyDef {
  label: string
  name: string
  action: KeyAction
}

const digit = (d: string): KeyDef => ({ label: d, name: d, action: { type: 'digit', digit: d } })

const FUNCTION_KEYS: KeyDef[] = [
  { label: 'AC', name: 'All clear', action: { type: 'clear' } },
  { label: '±', name: 'Toggle sign', action: { type: 'toggleSign' } },
  { label: '%', name: 'Percentage', action: { type: 'unary', operator: 'percentage' } },
  { label: '√', name: 'Square root', action: { type: 'unary', operator: 'sqrt' } },
  { label: '^', name: 'Power', action: { type: 'binary', operator: 'power' } },
]

const NUMBER_KEYS: KeyDef[] = [
  ...['7', '8', '9', '4', '5', '6', '1', '2', '3', '0'].map(digit),
  { label: '.', name: 'Decimal point', action: { type: 'decimal' } },
  { label: '⌫', name: 'Backspace', action: { type: 'backspace' } },
]

const OPERATOR_KEYS: KeyDef[] = [
  { label: '÷', name: 'Divide', action: { type: 'binary', operator: 'divide' } },
  { label: '×', name: 'Multiply', action: { type: 'binary', operator: 'multiply' } },
  { label: '−', name: 'Subtract', action: { type: 'binary', operator: 'subtract' } },
  { label: '+', name: 'Add', action: { type: 'binary', operator: 'add' } },
  { label: '=', name: 'Equals', action: { type: 'equals' } },
]

interface KeypadProps {
  onPress: (action: KeyAction) => void
  disabled: boolean
}

export function Keypad({ onPress, disabled }: KeypadProps) {
  const renderKey = (key: KeyDef, variant: Variant) => (
    <button
      key={key.name}
      type="button"
      className={`key key--${variant}`}
      aria-label={key.name}
      disabled={disabled}
      onClick={() => onPress(key.action)}
    >
      {key.label}
    </button>
  )

  return (
    <section className="keypad" aria-label="Keypad">
      <div className="keypad__functions">{FUNCTION_KEYS.map((k) => renderKey(k, 'function'))}</div>
      <div className="keypad__main">
        <div className="keypad__numbers">{NUMBER_KEYS.map((k) => renderKey(k, 'digit'))}</div>
        <div className="keypad__operators">{OPERATOR_KEYS.map((k) => renderKey(k, 'operator'))}</div>
      </div>
    </section>
  )
}
