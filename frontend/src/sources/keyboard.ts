import type { Command } from './commands'

/** The parts of a KeyboardEvent this source looks at. */
export interface KeyPress {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
}

/**
 * Keyboard source. Maps a key press to a command, or returns null to leave the
 * key to the browser (arrows, Home/End and Tab move the caret or focus;
 * Ctrl/Cmd shortcuts copy, paste and select all).
 */
export function keyboardCommand(press: KeyPress): Command | null {
  if (press.ctrlKey || press.metaKey || press.altKey) return null

  switch (press.key) {
    case 'Enter':
    case '=':
      return { type: 'evaluate' }
    case 'Backspace':
      return { type: 'remove', direction: 'backward' }
    case 'Delete':
      return { type: 'remove', direction: 'forward' }
  }
  // Printable characters; the Expression drops the ones it can't contain.
  return [...press.key].length === 1 ? { type: 'insert', text: press.key } : null
}
