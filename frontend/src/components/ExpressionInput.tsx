import { useEffect, useLayoutEffect, type RefObject } from 'react'
import { MAX_LENGTH, type Expression } from '../expression/Expression'
import { cutCommand, diffCommands, pasteCommand } from '../sources/clipboard'
import type { Command } from '../sources/commands'
import { keyboardCommand } from '../sources/keyboard'

interface ExpressionInputProps {
  expression: Expression
  onCommand: (command: Command) => void
  inputRef: RefObject<HTMLTextAreaElement | null>
  invalid: boolean
}

/**
 * Grows the field to fit its text. CSS caps it at four lines (enough for
 * MAX_LENGTH characters), and it scrolls past that.
 */
function fitHeight(field: HTMLTextAreaElement) {
  field.style.height = 'auto'
  // scrollHeight leaves out the border, which border-box sizing counts.
  field.style.height = `${field.scrollHeight + field.offsetHeight - field.clientHeight}px`
}

/**
 * The whole expression as one editable field that wraps onto up to four
 * lines. The browser draws the caret and selection, but every edit goes
 * through the keyboard and clipboard sources as commands, so the Expression
 * model stays the single source of truth. Enter evaluates, so the text never
 * holds a line break.
 */
export function ExpressionInput({ expression, onCommand, inputRef, invalid }: ExpressionInputProps) {
  // After each change, put the browser's caret where the model says it is.
  useLayoutEffect(() => {
    const input = inputRef.current
    if (!input) return
    const { start, end } = expression.selection
    if (input.selectionStart !== start || input.selectionEnd !== end) {
      input.setSelectionRange(start, end)
    }
  }, [expression, inputRef])

  useLayoutEffect(() => {
    if (inputRef.current) fitHeight(inputRef.current)
  }, [expression.text, inputRef])

  // The font scales with the field's width, so a resize can change the line count.
  useEffect(() => {
    const refit = () => inputRef.current && fitHeight(inputRef.current)
    window.addEventListener('resize', refit)
    return () => window.removeEventListener('resize', refit)
  }, [inputRef])

  return (
    <textarea
      ref={inputRef}
      rows={1}
      className="display__expression"
      value={expression.text}
      aria-label="Expression"
      maxLength={MAX_LENGTH}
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
