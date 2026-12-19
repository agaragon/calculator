import { describe, expect, it } from 'vitest'
import { Expression } from '../expression/Expression'
import { cutCommand, diffCommands, pasteCommand } from './clipboard'
import type { Command } from './commands'
import { keyboardCommand } from './keyboard'
import { KEYPAD } from './keypad'

const press = (key: string, modifiers: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean }> = {}) =>
  keyboardCommand({ key, ctrlKey: false, metaKey: false, altKey: false, ...modifiers })

describe('keyboard source', () => {
  it.each([
    ['Enter', { type: 'evaluate' }],
    ['=', { type: 'evaluate' }],
    ['Backspace', { type: 'remove', direction: 'backward' }],
    ['Delete', { type: 'remove', direction: 'forward' }],
    ['7', { type: 'insert', text: '7' }],
    ['*', { type: 'insert', text: '*' }],
    ['a', { type: 'insert', text: 'a' }],
  ])('%s → %j', (key, command) => {
    expect(press(key)).toEqual(command)
  })

  it.each(['ArrowLeft', 'Home', 'Tab', 'Shift', 'Escape'])('leaves %s to the browser', (key) => {
    expect(press(key)).toBeNull()
  })

  it('leaves shortcuts to the browser', () => {
    expect(press('v', { ctrlKey: true })).toBeNull()
    expect(press('c', { metaKey: true })).toBeNull()
    expect(press('1', { altKey: true })).toBeNull()
  })
})

describe('clipboard source', () => {
  it('pastes as an insert', () => {
    expect(pasteCommand('4200/12')).toEqual({ type: 'insert', text: '4200/12' })
  })

  it('cuts the selection', () => {
    expect(cutCommand(new Expression('4200÷12').select(0, 4))).toEqual({
      copied: '4200',
      command: { type: 'remove', direction: 'backward' },
    })
    expect(cutCommand(new Expression('4200'))).toBeNull()
  })
})

describe('diffCommands', () => {
  function apply(before: string, commands: Command[]): string {
    return commands
      .reduce((expr, c) => {
        if (c.type === 'select') return expr.select(c.start, c.end)
        if (c.type === 'remove') return expr.remove(c.direction)
        if (c.type === 'insert') return expr.insert(c.text)
        return expr
      }, new Expression(before))
      .toString()
  }

  it.each([
    ['12+3', '12+34'],
    ['12+3', '1+3'],
    ['12+3', '19+3'],
    ['12+3', ''],
    ['', '5'],
    ['1+1', '1+1'],
  ])('turns %j into %j', (before, after) => {
    expect(apply(before, diffCommands(before, after))).toBe(after)
  })
})

describe('keypad source', () => {
  const all = [...KEYPAD.functions, ...KEYPAD.numbers, ...KEYPAD.operators]

  it('has no sign toggle and has parentheses', () => {
    expect(all.map((k) => k.label)).not.toContain('±')
    expect(all.map((k) => k.label)).toEqual(expect.arrayContaining(['(', ')']))
  })

  it('only "=" evaluates', () => {
    expect(all.filter((k) => k.command.type === 'evaluate').map((k) => k.label)).toEqual(['='])
  })

  it('gives every key a unique accessible name', () => {
    expect(new Set(all.map((k) => k.name)).size).toBe(all.length)
  })
})
