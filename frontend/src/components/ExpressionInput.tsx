import { useLayoutEffect, type RefObject } from 'react'
import type { Expression } from '../expression/Expression'
import { cutCommand, diffCommands, pasteCommand } from '../sources/clipboard'
import type { Command } from '../sources/commands'
import { keyboardCommand } from '../sources/keyboard'

interface ExpressionInputProps {
  expression: Expression
  onCommand: (command: Command) => void
  inputRef: RefObject<HTMLInputElement | null>
  invalid: boolean
  muted: boolean
}

/**
 * The whole expression as one editable line. The browser draws the caret and
 * selection, but every edit goes through the keyboard and clipboard sources
 * as commands, so the Expression model stays the single source of truth.
 */
export function ExpressionInput({ expression, onCommand, inputRef, invalid, muted }: ExpressionInputProps) {
  // After each change, put the browser's caret where the model says it is.
  useLayoutEffect(() => {
    const input = inputRef.current
    if (!input) return
    const { start, end } = expression.selection
    if (input.selectionStart !== start || input.selectionEnd !== end) {
      input.setSelectionRange(start, end)
    }
  }, [expression, inputRef])

  return (
    <input
      ref={inputRef}
      className={`display__expression${muted ? ' display__expression--muted' : ''}`}
      value={expression.text}
      aria-label="Expression"
      aria-invalid={invalid}
      // Keep phones from opening their own keyboard; the keypad is the input there.
      inputMode="none"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      autoFocus
      onKeyDown={(event) => {
        const command = keyboardCommand(event)
        if (command) {
          event.preventDefault()
          onCommand(command)
        }
      }}
      onPaste={(event) => {
        event.preventDefault()
        onCommand(pasteCommand(event.clipboardData.getData('text')))
      }}
      onCut={(event) => {
        event.preventDefault()
        const cut = cutCommand(expression)
        if (cut) {
          event.clipboardData.setData('text/plain', cut.copied)
          onCommand(cut.command)
        }
      }}
      onDrop={(event) => event.preventDefault()}
      onSelect={(event) => {
        const { selectionStart, selectionEnd } = event.currentTarget
        onCommand({ type: 'select', start: selectionStart ?? 0, end: selectionEnd ?? 0 })
      }}
      onChange={(event) => diffCommands(expression.text, event.currentTarget.value).forEach(onCommand)}
    />
  )
}
