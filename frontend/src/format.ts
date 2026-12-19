const formatter = new Intl.NumberFormat('en-US', { useGrouping: false, maximumSignificantDigits: 15 })

/**
 * Turns a computed number into expression text the user can keep editing and
 * the backend can parse again: no thousands separators and no exponential
 * notation. Rounds to 15 significant digits, which drops binary
 * floating-point noise (0.1 + 0.2 → "0.3").
 */
export function resultText(value: number): string {
  // `+ 0` turns -0 into 0, so a result never shows as "-0".
  return formatter.format(value + 0)
}
