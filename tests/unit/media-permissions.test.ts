import type { Session, WebContents } from 'electron'
import { describe, expect, it, vi } from 'vitest'
import { allowOnlyMicrophone } from '../../src/main/media-permissions'

const overlay = {} as WebContents
const other = {} as WebContents

function setup() {
  const session = { setPermissionRequestHandler: vi.fn(), setPermissionCheckHandler: vi.fn() }
  allowOnlyMicrophone(session as unknown as Session, (contents) => contents === overlay)
  const request = session.setPermissionRequestHandler.mock.calls[0]?.[0]
  const check = session.setPermissionCheckHandler.mock.calls[0]?.[0]
  return {
    request(contents: WebContents, permission: string, mediaTypes?: string[]) {
      const callback = vi.fn()
      request(contents, permission, callback, { mediaTypes })
      return callback.mock.calls[0]?.[0] as boolean
    },
    check: (contents: WebContents, permission: string, mediaType: string) =>
      check(contents, permission, '', { mediaType }) as boolean,
  }
}

describe('permissions', () => {
  it('gives the overlay the microphone', () => {
    const { request, check } = setup()

    expect(request(overlay, 'media', ['audio'])).toBe(true)
    expect(check(overlay, 'media', 'audio')).toBe(true)
  })

  it.each([
    ['another window', other, 'media', ['audio']],
    ['the camera', overlay, 'media', ['audio', 'video']],
    ['screen capture', overlay, 'media', []],
    ['geolocation', overlay, 'geolocation', undefined],
    ['notifications', other, 'notifications', undefined],
  ])('refuses %s', (_name, contents, permission, types) => {
    expect(setup().request(contents, permission, types)).toBe(false)
  })

  it('refuses checks for anything but the overlay microphone', () => {
    const { check } = setup()

    expect(check(other, 'media', 'audio')).toBe(false)
    expect(check(overlay, 'media', 'video')).toBe(false)
  })
})
