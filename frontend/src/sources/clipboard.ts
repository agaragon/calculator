import type { Expression } from '../expression/Expression'
import type { Command } from './commands'

/** Clipboard source: pasted text is inserted at the caret, replacing any selection. */
export function pasteCommand(text: string): Command {
  return { type: 'insert', text }
}

/**
 * Cutting copies the selected text and removes it. Returns null when nothing
 * is selected, so there is nothing to cut.
 */
export function cutCommand(expression: Expression): { copied: string; command: Command } | null {
  if (expression.selection.isCaret()) return null
  return { copied: expression.selectedText(), command: { type: 'remove', direction: 'backward' } }
}

/**
 * Fallback for edits the browser makes without a key press or clipboard event
 * (undo, autocorrect, IME composition): turns the old and new text into the
 * select + insert/remove commands that produce the same change.
 */
export function diffCommands(before: string, after: string): Command[] {
  let prefix = 0
  while (prefix < before.length && prefix < after.length && before[prefix] === after[prefix]) prefix++

  let suffix = 0
  while (
    suffix < before.length - prefix &&
    suffix < after.length - prefix &&
    before[before.length - 1 - suffix] === after[after.length - 1 - suffix]
  ) {
    suffix++
  }

  const removedEnd = before.length - suffix
  const inserted = after.slice(prefix, after.length - suffix)
  const commands: Command[] = [{ type: 'select', start: prefix, end: removedEnd }]
  if (removedEnd > prefix) commands.push({ type: 'remove', direction: 'backward' })
  if (inserted !== '') commands.push({ type: 'insert', text: inserted })
  return commands
}
