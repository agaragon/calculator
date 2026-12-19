import { describe, expect, it } from 'vitest'
import { formatInput, formatNumber } from './format'

describe('formatNumber', () => {
  it.each([
    [4200, '4,200'],
    [362, '362'],
    [-1234.5, '-1,234.5'],
    [0.1 + 0.2, '0.3'],
    [0, '0'],
    [1e21, '1e+21'],
    [1.23456789e-12, '1.234568e-12'],
  ])('formats %s as %s', (value, expected) => {
    expect(formatNumber(value)).toBe(expected)
  })
})

describe('formatInput', () => {
  it.each([
    ['0', '0'],
    ['4200', '4,200'],
    ['4200.', '4,200.'],
    ['4200.50', '4,200.50'],
    ['-12', '-12'],
    ['-0.0', '-0.0'],
    ['1e+21', '1e+21'],
  ])('formats %s as %s', (input, expected) => {
    expect(formatInput(input)).toBe(expected)
  })
})
