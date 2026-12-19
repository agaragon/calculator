import { describe, expect, it } from 'vitest'
import { resultText } from './format'

describe('resultText', () => {
  it.each([
    [362, '362'],
    [4200, '4200'],
    [-1234.5, '-1234.5'],
    [0.1 + 0.2, '0.3'],
    [1 / 3, '0.333333333333333'],
    [-0, '0'],
    [1e21, '1000000000000000000000'],
    [1.5e-7, '0.00000015'],
  ])('writes %s as %s', (value, expected) => {
    expect(resultText(value)).toBe(expected)
  })
})
