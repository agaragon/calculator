import type { Expression } from '../expression/Expression'
import type { Command } from './commands'

/**
 * The previous expression as a Source: clicking it replaces the whole current
 * expression with it, by selecting everything, removing it and inserting the
 * previous text.
 */
export function recallCommands(current: Expression, previous: string): Command[] {
  return [
    { type: 'select', start: 0, end: current.text.length },
    { type: 'remove', direction: 'backward' },
    { type: 'insert', text: previous },
  ]
}
