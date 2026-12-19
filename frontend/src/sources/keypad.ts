import type { Command } from './commands'

export type KeyVariant = 'function' | 'digit' | 'operator'

/** One keypad button and the command it sends. */
export interface KeypadKey {
  label: string
  /** Accessible name. */
  name: string
  command: Command
}

const insert = (text: string): Command => ({ type: 'insert', text })
const digit = (d: string): KeypadKey => ({ label: d, name: d, command: insert(d) })

/** Keypad source, laid out in three groups. */
export const KEYPAD: Record<'functions' | 'numbers' | 'operators', KeypadKey[]> = {
  functions: [
    { label: 'AC', name: 'All clear', command: { type: 'clear' } },
    { label: '(', name: 'Open parenthesis', command: insert('(') },
    { label: ')', name: 'Close parenthesis', command: insert(')') },
    { label: '%', name: 'Percent', command: insert('%') },
    { label: '√', name: 'Square root', command: insert('√') },
    { label: '^', name: 'Power', command: insert('^') },
  ],
  numbers: [
    ...['7', '8', '9', '4', '5', '6', '1', '2', '3', '0'].map(digit),
    { label: '.', name: 'Decimal point', command: insert('.') },
    { label: '⌫', name: 'Backspace', command: { type: 'remove', direction: 'backward' } },
  ],
  operators: [
    { label: '÷', name: 'Divide', command: insert('÷') },
    { label: '×', name: 'Multiply', command: insert('×') },
    { label: '−', name: 'Subtract', command: insert('−') },
    { label: '+', name: 'Add', command: insert('+') },
    { label: '=', name: 'Equals', command: { type: 'evaluate' } },
  ],
}
