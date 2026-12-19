import { describe, expect, it, vi } from 'vitest'
import { createExpressionClient, ExpressionApiError } from './expressionClient'

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('createExpressionClient', () => {
  it('posts the expression and resolves with the result', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(200, { result: 362 }))
    const evaluate = createExpressionClient('http://api', fetchImpl)

    await expect(evaluate('4200÷12+√144')).resolves.toBe(362)

    expect(fetchImpl).toHaveBeenCalledWith('http://api/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expression: '4200÷12+√144' }),
    })
  })

  it('throws the API error code, message and position', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse(400, { error: { code: 'unexpected_token', message: 'unexpected "×"', position: 4 } }),
    )
    const error = await createExpressionClient('', fetchImpl)('4 + × 2').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ExpressionApiError)
    expect(error).toMatchObject({ code: 'unexpected_token', message: 'unexpected "×"', position: 4 })
  })

  it('leaves the position undefined when the API has none', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse(400, { error: { code: 'invalid_request', message: 'bad body' } }),
    )
    const error = await createExpressionClient('', fetchImpl)('1').catch((e: unknown) => e)

    expect(error).toMatchObject({ code: 'invalid_request', position: undefined })
  })

  it('throws network_error when the request cannot be sent', async () => {
    const evaluate = createExpressionClient('', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(evaluate('1+2')).rejects.toMatchObject({ code: 'network_error' })
  })

  it('throws http_error for an error response without an API error body', async () => {
    const evaluate = createExpressionClient('', vi.fn().mockResolvedValue(new Response('Bad Gateway', { status: 502 })))
    await expect(evaluate('1+2')).rejects.toMatchObject({ code: 'http_error' })
  })

  it('throws invalid_response for a success response without a numeric result', async () => {
    const evaluate = createExpressionClient('', vi.fn().mockResolvedValue(jsonResponse(200, { result: '3' })))
    await expect(evaluate('1+2')).rejects.toMatchObject({ code: 'invalid_response' })
  })
})
