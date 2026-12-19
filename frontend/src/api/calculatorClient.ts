/** Operation names accepted by POST /calculate. */
export type Operation =
  | 'add'
  | 'subtract'
  | 'multiply'
  | 'divide'
  | 'power'
  | 'sqrt'
  | 'percentage'

/** Performs one operation on the backend and resolves with its result. */
export type CalculateFn = (operation: Operation, operands: number[]) => Promise<number>

/**
 * Error thrown by the client. `code` is the backend's error code, or one of
 * `network_error`, `http_error` or `invalid_response` for failures that happen
 * before a well-formed API error is received.
 */
export class CalculatorApiError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'CalculatorApiError'
    this.code = code
  }
}

interface ErrorBody {
  error: { code: string; message: string }
}

function isErrorBody(body: unknown): body is ErrorBody {
  const error = (body as ErrorBody | null)?.error
  return typeof error?.code === 'string' && typeof error?.message === 'string'
}

function isResultBody(body: unknown): body is { result: number } {
  return typeof (body as { result?: unknown } | null)?.result === 'number'
}

/**
 * Creates a client for the calculator API. `baseUrl` defaults to the current
 * origin; `fetchImpl` is injectable for tests.
 */
export function createCalculatorClient(
  baseUrl = '',
  fetchImpl: typeof fetch = (...args) => fetch(...args),
): CalculateFn {
  return async (operation, operands) => {
    let response: Response
    try {
      response = await fetchImpl(`${baseUrl}/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ operation, operands }),
      })
    } catch {
      throw new CalculatorApiError('network_error', "Couldn't reach the calculator service.")
    }

    const body: unknown = await response.json().catch(() => null)

    if (!response.ok) {
      if (isErrorBody(body)) {
        throw new CalculatorApiError(body.error.code, body.error.message)
      }
      throw new CalculatorApiError('http_error', `The server responded with status ${response.status}.`)
    }
    if (!isResultBody(body)) {
      throw new CalculatorApiError('invalid_response', 'The server sent an unexpected response.')
    }
    return body.result
  }
}
