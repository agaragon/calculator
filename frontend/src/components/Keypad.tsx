import type { Command } from '../sources/commands'
import { KEYPAD, type KeypadKey, type KeyVariant } from '../sources/keypad'

interface KeypadProps {
  onCommand: (command: Command) => void
  disabled: boolean
}

export function Keypad({ onCommand, disabled }: KeypadProps) {
  const renderKey = (key: KeypadKey, variant: KeyVariant) => (
    <button
      key={key.name}
      type="button"
      className={`key key--${variant}`}
      aria-label={key.name}
      disabled={disabled}
      // Keep focus (and the caret) in the expression while tapping keys.
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => onCommand(key.command)}
    >
      {key.label}
    </button>
  )

  return (
    <section className="keypad" aria-label="Keypad">
      <div className="keypad__functions">{KEYPAD.functions.map((k) => renderKey(k, 'function'))}</div>
      <div className="keypad__main">
        <div className="keypad__numbers">{KEYPAD.numbers.map((k) => renderKey(k, 'digit'))}</div>
        <div className="keypad__operators">{KEYPAD.operators.map((k) => renderKey(k, 'operator'))}</div>
      </div>
    </section>
  )
}
