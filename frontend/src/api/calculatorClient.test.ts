import { describe, expect, it, vi } from 'vitest'
import { CalculatorApiError, createCalculatorClient } from './calculatorClient'

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('createCalculatorClient', () => {
  it('posts the operation and operands and resolves with the result', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(200, { result: 350 }))
    const calculate = createCalculatorClient('http://api', fetchImpl)

    await expect(calculate('divide', [4200, 12])).resolves.toBe(350)

    expect(fetchImpl).toHaveBeenCalledWith('http://api/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ operation: 'divide', operands: [4200, 12] }),
    })
  })

  it('throws the API error code and message on an error response', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse(400, { error: { code: 'division_by_zero', message: 'cannot divide by zero' } }),
    )
    const calculate = createCalculatorClient('', fetchImpl)

    const error = await calculate('divide', [1, 0]).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(CalculatorApiError)
    expect(error).toMatchObject({ code: 'division_by_zero', message: 'cannot divide by zero' })
  })

  it('throws network_error when the request cannot be sent', async () => {
    const calculate = createCalculatorClient('', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    await expect(calculate('add', [1, 2])).rejects.toMatchObject({ code: 'network_error' })
  })

  it('throws http_error for an error response without an API error body', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response('Bad Gateway', { status: 502 }))
    const calculate = createCalculatorClient('', fetchImpl)

    await expect(calculate('add', [1, 2])).rejects.toMatchObject({ code: 'http_error' })
  })

  it('throws invalid_response for a success response without a numeric result', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(200, { result: '3' }))
    const calculate = createCalculatorClient('', fetchImpl)

    await expect(calculate('add', [1, 2])).rejects.toMatchObject({ code: 'invalid_response' })
  })
})
