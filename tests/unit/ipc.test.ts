import { channels, createHandler } from '@shared/ipc'
import { describe, expect, it, vi } from 'vitest'

const echo = createHandler(channels.appPing, ({ message }) => ({ message }))

describe('createHandler', () => {
  it('returns the validated response for a valid request', async () => {
    await expect(echo({ message: 'hi' })).resolves.toEqual({ ok: true, data: { message: 'hi' } })
  })

  it.each([
    ['missing payload', undefined],
    ['wrong type', { message: 1 }],
    ['empty message', { message: '' }],
    ['too long message', { message: 'x'.repeat(101) }],
    ['unknown field', { message: 'hi', extra: true }],
  ])('rejects an invalid app:ping payload: %s', async (_name, payload) => {
    const handle = vi.fn()
    const result = await createHandler(channels.appPing, handle)(payload)

    expect(result).toMatchObject({ ok: false, error: { code: 'invalid_request' } })
    expect(handle).not.toHaveBeenCalled()
  })

  it('returns a typed error without the thrown details when the handler throws', async () => {
    const result = await createHandler(channels.appPing, () => {
      throw new Error('secret detail')
    })({ message: 'hi' })

    expect(result).toEqual({
      ok: false,
      error: { code: 'unknown', message: 'app:ping: request failed' },
    })
  })

  it('rejects a response that does not match the schema', async () => {
    const result = await createHandler(channels.appPing, () => ({ message: 'hi', extra: 1 }))({
      message: 'hi',
    })

    expect(result).toMatchObject({ ok: false, error: { code: 'invalid_response' } })
  })
})
