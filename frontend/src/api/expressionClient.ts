/** Sends an expression to the backend and resolves with its value. */
export type EvaluateFn = (expression: string) => Promise<number>

/**
 * Error thrown by the client. `code` is the backend's error code, or one of
 * `network_error`, `http_error` or `invalid_response` for failures that happen
 * before a well-formed API error is received. `position` is the character
 * index of the problem, when the backend reports one.
 */
export class ExpressionApiError extends Error {
  readonly code: string
  readonly position?: number

  constructor(code: string, message: string, position?: number) {
    super(message)
    this.name = 'ExpressionApiError'
    this.code = code
    this.position = position
  }
}

interface ErrorBody {
  error: { code: string; message: string; position?: number }
}

function isErrorBody(body: unknown): body is ErrorBody {
  const error = (body as ErrorBody | null)?.error
  return typeof error?.code === 'string' && typeof error?.message === 'string'
}

function isResultBody(body: unknown): body is { result: number } {
  return typeof (body as { result?: unknown } | null)?.result === 'number'
}

/**
 * Creates a client for POST /evaluate. `baseUrl` defaults to the current
 * origin; `fetchImpl` is injectable for tests.
 */
export function createExpressionClient(
  baseUrl = '',
  fetchImpl: typeof fetch = (...args) => fetch(...args),
): EvaluateFn {
  return async (expression) => {
    let response: Response
    try {
      response = await fetchImpl(`${baseUrl}/evaluate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expression }),
      })
    } catch {
      throw new ExpressionApiError('network_error', "Couldn't reach the server.")
    }

    const body: unknown = await response.json().catch(() => null)

    if (!response.ok) {
      if (isErrorBody(body)) {
        const { code, message, position } = body.error
        throw new ExpressionApiError(code, message, typeof position === 'number' ? position : undefined)
      }
      throw new ExpressionApiError('http_error', `The server responded with status ${response.status}.`)
    }
    if (!isResultBody(body)) {
      throw new ExpressionApiError('invalid_response', 'The server sent an unexpected response.')
    }
    return body.result
  }
}
