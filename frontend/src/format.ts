const resultFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 10 })
const integerFormatter = new Intl.NumberFormat('en-US')

/** Largest magnitude shown in plain notation before switching to exponential. */
const PLAIN_LIMIT = 1e15

/**
 * Formats a computed number for display, e.g. 4200 → "4,200". Rounds away
 * binary floating-point noise (0.1 + 0.2 → "0.3") and uses exponential
 * notation for very large or very small magnitudes.
 */
export function formatNumber(value: number): string {
  const abs = Math.abs(value)
  if (abs !== 0 && (abs >= PLAIN_LIMIT || abs < 1e-10)) {
    return value.toExponential(6).replace(/\.?0+e/, 'e')
  }
  return resultFormatter.format(value)
}

/**
 * Formats the raw text the user is typing, keeping a trailing "." or trailing
 * zeros that formatNumber would drop: "4200.50" → "4,200.50".
 */
export function formatInput(input: string): string {
  if (/e/i.test(input)) return formatNumber(Number(input))

  const negative = input.startsWith('-')
  const [integer, fraction] = (negative ? input.slice(1) : input).split('.')
  const grouped = integerFormatter.format(Number(integer || '0'))
  const sign = negative ? '-' : ''
  return fraction === undefined ? `${sign}${grouped}` : `${sign}${grouped}.${fraction}`
}
