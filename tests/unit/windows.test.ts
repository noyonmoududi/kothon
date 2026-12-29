import { contentSecurityPolicy } from '@shared/csp'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSecureWindow } from '../../src/main/windows'

const electron = vi.hoisted(() => ({
  app: { isPackaged: false },
  BrowserWindow: vi.fn(
    class {
      webContents = { on: vi.fn(), setWindowOpenHandler: vi.fn() }
      loadURL = vi.fn()
      loadFile = vi.fn()
    },
  ),
}))
vi.mock('electron', () => electron)
vi.mock('../../resources/icons/icon.ico?asset', () => ({ default: 'icon.ico' }))

function create() {
  const window = vi.mocked(createSecureWindow({ width: 100 }))
  const options = electron.BrowserWindow.mock.calls.at(-1) as unknown as [
    { webPreferences: Record<string, unknown> },
  ]
  return { window, preferences: options[0].webPreferences }
}

function navigate(window: ReturnType<typeof create>['window'], name: string, url: string) {
  const calls = vi.mocked(window.webContents.on).mock.calls as unknown as [
    string,
    (event: { url: string; preventDefault: () => void }) => void,
  ][]
  const preventDefault = vi.fn()
  calls.find(([event]) => event === name)?.[1]({ url, preventDefault })
  return preventDefault
}

afterEach(() => {
  vi.unstubAllEnvs()
  electron.app.isPackaged = false
})

describe('createSecureWindow', () => {
  it('sets every required security flag', () => {
    expect(create().preferences).toMatchObject({
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      webviewTag: false,
    })
  })

  it('gives the window the generated app icon', () => {
    create()

    expect(electron.BrowserWindow).toHaveBeenLastCalledWith(
      expect.objectContaining({ icon: 'icon.ico' }),
    )
  })

  it('denies window.open', () => {
    const { window } = create()
    const handler = vi.mocked(window.webContents.setWindowOpenHandler).mock.calls[0]?.[0]

    expect(handler?.({ url: 'https://example.com' } as never)).toEqual({ action: 'deny' })
  })

  it.each(['will-navigate', 'will-redirect'])('blocks %s', (name) => {
    vi.stubEnv('ELECTRON_RENDERER_URL', '')
    const { window } = create()

    expect(navigate(window, name, 'https://example.com')).toHaveBeenCalled()
    expect(navigate(window, name, 'file:///C:/other.html')).toHaveBeenCalled()
  })

  it('allows only the dev server origin in development', () => {
    vi.stubEnv('ELECTRON_RENDERER_URL', 'http://localhost:5173')
    const { window } = create()

    expect(navigate(window, 'will-navigate', 'http://localhost:5173/')).not.toHaveBeenCalled()
    expect(navigate(window, 'will-navigate', 'http://localhost:9999/')).toHaveBeenCalled()
  })

  it('ignores the dev server URL in a packaged app', () => {
    vi.stubEnv('ELECTRON_RENDERER_URL', 'http://localhost:5173')
    electron.app.isPackaged = true
    const { window } = create()

    expect(window.loadURL).not.toHaveBeenCalled()
    expect(navigate(window, 'will-navigate', 'http://localhost:5173/')).toHaveBeenCalled()
  })
})

describe('contentSecurityPolicy', () => {
  it('allows no inline code, eval or remote content in a build', () => {
    const policy = contentSecurityPolicy(false)

    expect(policy).toContain("default-src 'none'")
    expect(policy).toContain("script-src 'self';")
    expect(policy).not.toMatch(/unsafe|http|ws:|\*/)
  })
})
