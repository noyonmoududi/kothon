import { describe, expect, it, vi } from 'vitest'
import { handleWindowClose } from '../../src/main/close-behavior'

function close(state: { closeToTray: boolean; quitting: boolean }) {
  const event = { preventDefault: vi.fn() }
  const actions = { hide: vi.fn(), quit: vi.fn() }
  handleWindowClose(event, state, actions)
  return { event, ...actions }
}

describe('handleWindowClose', () => {
  it('hides to the tray when keep running is on', () => {
    const { event, hide, quit } = close({ closeToTray: true, quitting: false })

    expect(event.preventDefault).toHaveBeenCalled()
    expect(hide).toHaveBeenCalled()
    expect(quit).not.toHaveBeenCalled()
  })

  it('quits the app when keep running is off', () => {
    const { event, hide, quit } = close({ closeToTray: false, quitting: false })

    expect(event.preventDefault).not.toHaveBeenCalled()
    expect(quit).toHaveBeenCalled()
    expect(hide).not.toHaveBeenCalled()
  })

  it.each([true, false])('lets the window close while quitting (close to tray: %s)', (on) => {
    const { event, hide, quit } = close({ closeToTray: on, quitting: true })

    expect(event.preventDefault).not.toHaveBeenCalled()
    expect(hide).not.toHaveBeenCalled()
    expect(quit).not.toHaveBeenCalled()
  })
})
