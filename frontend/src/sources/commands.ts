import type { RemoveDirection } from '../expression/Expression'

/**
 * What a Source (keypad, keyboard, clipboard) asks for. Edits change the
 * Expression locally; only `evaluate` reaches the backend.
 */
export type Command =
  | { type: 'insert'; text: string }
  | { type: 'remove'; direction: RemoveDirection }
  | { type: 'select'; start: number; end: number }
  | { type: 'clear' }
  | { type: 'evaluate' }
