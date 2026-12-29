import { describe, expect, it, vi } from 'vitest'
import { applyAutostart } from '../../src/main/autostart'

const fakeApp = (isPackaged = true) => ({ isPackaged, setLoginItemSettings: vi.fn() })

describe('applyAutostart', () => {
  it.each([true, false])('writes the login item: %s, starting hidden', (enabled) => {
    const app = fakeApp()

    applyAutostart(app, 'C:\\Apps\\Kothon\\Kothon.exe', enabled)

    expect(app.setLoginItemSettings).toHaveBeenCalledWith({
      openAtLogin: enabled,
      name: 'Kothon',
      path: 'C:\\Apps\\Kothon\\Kothon.exe',
      args: ['--hidden'],
    })
  })

  it('keeps one entry and points it at the new path after an update', () => {
    const app = fakeApp()

    applyAutostart(app, 'C:\\old\\Kothon.exe', true)
    applyAutostart(app, 'C:\\new\\Kothon.exe', true)

    const [first, second] = app.setLoginItemSettings.mock.calls.map(([settings]) => settings)
    expect(second.name).toBe(first.name)
    expect(second.path).toBe('C:\\new\\Kothon.exe')
  })

  it('leaves Windows alone in an unpackaged run', () => {
    const app = fakeApp(false)

    applyAutostart(app, 'electron.exe', true)

    expect(app.setLoginItemSettings).not.toHaveBeenCalled()
  })
})
