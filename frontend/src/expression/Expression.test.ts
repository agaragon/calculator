import { describe, expect, it } from 'vitest'
import { Expression, MAX_LENGTH, normalize } from './Expression'
import { Selection } from './Selection'

describe('normalize', () => {
  it.each([
    ['4200/12+√144', '4200÷12+√144'],
    ['2*3-1', '2×3−1'],
    ['(1 + 2)^2 %', '(1 + 2)^2 %'],
    ['12abc34', '1234'],
    ['1\t+\n2', '1 + 2'],
    ['$1,000.50', '1000.50'],
  ])('%j becomes %j', (input, expected) => {
    expect(normalize(input)).toBe(expected)
  })
})

describe('Selection', () => {
  it('orders its ends and knows when it is a caret', () => {
    const selection = new Selection(5, 2)
    expect([selection.start, selection.end]).toEqual([2, 5])
    expect(selection.isCaret()).toBe(false)
    expect(Selection.caret(3).isCaret()).toBe(true)
  })
})

describe('Expression', () => {
  it('starts empty with the caret at 0', () => {
    const expression = new Expression()
    expect(expression.toString()).toBe('')
    expect(expression.selection).toEqual(Selection.caret(0))
  })

  it('puts the caret at the end by default', () => {
    expect(new Expression('12+3').selection).toEqual(Selection.caret(4))
  })

  describe('insert', () => {
    it('appends at the caret and moves the caret after the text', () => {
      const expression = new Expression().insert('4').insert('2')
      expect(expression.text).toBe('42')
      expect(expression.selection).toEqual(Selection.caret(2))
    })

    it('inserts in the middle', () => {
      const expression = new Expression('12+3').select(2).insert('×4')
      expect(expression.text).toBe('12×4+3')
      expect(expression.selection).toEqual(Selection.caret(4))
    })

    it('replaces the selection', () => {
      const expression = new Expression('4200÷12').select(0, 4).insert('99')
      expect(expression.text).toBe('99÷12')
      expect(expression.selection).toEqual(Selection.caret(2))
    })

    it('normalizes pasted text', () => {
      expect(new Expression().insert('(2+3)*4').text).toBe('(2+3)×4')
    })

    it('ignores text with nothing allowed in it, keeping the selection', () => {
      const expression = new Expression('123').select(0, 3)
      expect(expression.insert('abc')).toBe(expression)
    })
  })

  describe('length limit', () => {
    const full = new Expression('1'.repeat(MAX_LENGTH))

    it('cuts off text that would go past the limit', () => {
      const expression = new Expression('1'.repeat(MAX_LENGTH - 2)).insert('2345')
      expect(expression.text).toBe('1'.repeat(MAX_LENGTH - 2) + '23')
      expect(expression.selection).toEqual(Selection.caret(MAX_LENGTH))
    })

    it('ignores inserts into a full expression', () => {
      expect(full.insert('2')).toBe(full)
    })

    it('counts the selection as room, since insert replaces it', () => {
      const expression = full.select(0, 3).insert('×2+5')
      expect(expression.text).toBe('×2+' + '1'.repeat(MAX_LENGTH - 3))
    })
  })

  describe('remove', () => {
    it('deletes the character before the caret', () => {
      const expression = new Expression('123').remove()
      expect(expression.text).toBe('12')
      expect(expression.selection).toEqual(Selection.caret(2))
    })

    it('deletes the character after the caret when going forward', () => {
      const expression = new Expression('123').select(1).remove('forward')
      expect(expression.text).toBe('13')
      expect(expression.selection).toEqual(Selection.caret(1))
    })

    it('deletes the selection in either direction', () => {
      expect(new Expression('12345').select(1, 4).remove().text).toBe('15')
      expect(new Expression('12345').select(1, 4).remove('forward').text).toBe('15')
    })

    it('does nothing at the edges', () => {
      const atStart = new Expression('12').select(0)
      expect(atStart.remove()).toBe(atStart)
      const atEnd = new Expression('12')
      expect(atEnd.remove('forward')).toBe(atEnd)
    })
  })

  describe('select', () => {
    it('clamps positions to the text', () => {
      expect(new Expression('123').select(-5, 99).selection).toEqual(new Selection(0, 3))
    })

    it('returns the same instance when nothing changes', () => {
      const expression = new Expression('123')
      expect(expression.select(3)).toBe(expression)
    })

    it('exposes the selected text', () => {
      expect(new Expression('4200÷12').select(0, 4).selectedText()).toBe('4200')
    })
  })

  it('clears to an empty expression', () => {
    expect(new Expression('1+1').clear()).toEqual(new Expression())
  })
})
