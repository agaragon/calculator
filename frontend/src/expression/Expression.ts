import { Selection } from './Selection'

/** Characters an expression may contain, in their display form. */
const ALLOWED = /[0-9.+−×÷^√%() ]/

/** ASCII characters accepted from the keyboard or clipboard, and what they become. */
const ALIASES: Record<string, string> = {
  '-': '−',
  '*': '×',
  '/': '÷',
}

/**
 * Converts typed or pasted text to display form: maps ASCII aliases to their
 * symbols, turns tabs and line breaks into spaces, and drops anything else
 * the expression can't contain.
 */
export function normalize(text: string): string {
  return [...text]
    .map((char) => ALIASES[char] ?? (/\s/.test(char) ? ' ' : char))
    .filter((char) => ALLOWED.test(char))
    .join('')
}

/** The longest expression, in characters. The backend enforces the same limit. */
export const MAX_LENGTH = 60

export type RemoveDirection = 'backward' | 'forward'

/**
 * The expression being edited: its text plus the caret or selection. It never
 * calculates anything; evaluation is the backend's job. Instances are
 * immutable: every edit returns a new Expression.
 */
export class Expression {
  readonly text: string
  readonly selection: Selection

  constructor(text = '', selection: Selection = Selection.caret(text.length)) {
    this.text = text
    this.selection = clamp(selection, text.length)
  }

  /**
   * Replaces the selection (or inserts at the caret) and puts the caret after
   * the new text. Text that would go past MAX_LENGTH is cut off, as a
   * maxlength input does.
   */
  insert(text: string): Expression {
    const { start, end } = this.selection
    const room = MAX_LENGTH - (this.text.length - (end - start))
    const clean = normalize(text).slice(0, Math.max(room, 0))
    if (clean === '') return this

    const next = this.text.slice(0, start) + clean + this.text.slice(end)
    return new Expression(next, Selection.caret(start + clean.length))
  }

  /** Deletes the selection, or else one character before ("backward") or after ("forward") the caret. */
  remove(direction: RemoveDirection = 'backward'): Expression {
    let { start, end } = this.selection
    if (this.selection.isCaret()) {
      if (direction === 'backward') start = Math.max(0, start - 1)
      else end = Math.min(this.text.length, end + 1)
    }
    if (start === end) return this

    return new Expression(this.text.slice(0, start) + this.text.slice(end), Selection.caret(start))
  }

  /** Moves the caret, or selects a range. Positions outside the text are clamped. */
  select(start: number, end: number = start): Expression {
    const selection = new Selection(start, end)
    return selection.equals(this.selection) ? this : new Expression(this.text, selection)
  }

  clear(): Expression {
    return new Expression()
  }

  /** The selected text, or "" for a caret. */
  selectedText(): string {
    return this.text.slice(this.selection.start, this.selection.end)
  }

  toString(): string {
    return this.text
  }
}

function clamp(selection: Selection, length: number): Selection {
  const start = Math.min(Math.max(selection.start, 0), length)
  const end = Math.min(Math.max(selection.end, 0), length)
  return start === selection.start && end === selection.end ? selection : new Selection(start, end)
}
