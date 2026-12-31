import { MODE_NAMES, type ModeId } from '@shared/modes'
import { describe, expect, it, vi } from 'vitest'
import { buildTrayMenu, createTrayController, type TrayDeps } from '../../src/main/tray'

const actions = () => ({
  open: vi.fn(),
  openSettings: vi.fn(),
  togglePause: vi.fn(),
  startListening: vi.fn(),
  quit: vi.fn(),
  setMode: vi.fn(),
})
const click = (item: unknown) => (item as { click: () => void }).click()
const labelled = (menu: ReturnType<typeof buildTrayMenu>, label: string) => {
  const item = menu.find((entry) => entry.label === label)
  if (!item) throw new Error(`no menu item ${label}`)
  return item
}

describe('buildTrayMenu', () => {
  it('lists exactly the specified items, with no clear or debug entries', () => {
    const menu = buildTrayMenu({ paused: false, mode: 'dictation' }, actions())

    expect(menu.map((item) => item.label ?? item.type)).toEqual([
      'Open Kothon',
      'Start listening',
      'Mode',
      'Pause hotkey',
      'Settings',
      'separator',
      'Quit',
    ])
  })

  it('lists the modes, marks the active one and switches', () => {
    const handlers = actions()
    const menu = buildTrayMenu({ paused: false, mode: 'professional' }, handlers)
    const modes = labelled(menu, 'Mode').submenu as ReturnType<typeof buildTrayMenu>

    expect(modes.map(({ label }) => label)).toEqual(Object.values(MODE_NAMES))
    expect(modes.filter(({ checked }) => checked).map(({ label }) => label)).toEqual([
      'Professional',
    ])
    click(labelled(modes, 'Translate'))
    expect(handlers.setMode).toHaveBeenCalledExactlyOnceWith('translate')
  })

  it('starts listening, except while the hotkey is paused', () => {
    expect(
      labelled(buildTrayMenu({ paused: false, mode: 'dictation' }, actions()), 'Start listening')
        .enabled,
    ).toBe(true)
    expect(
      labelled(buildTrayMenu({ paused: true, mode: 'dictation' }, actions()), 'Start listening')
        .enabled,
    ).toBe(false)
  })

  it.each([
    ['Open Kothon', 'open'],
    ['Start listening', 'startListening'],
    ['Pause hotkey', 'togglePause'],
    ['Settings', 'openSettings'],
    ['Quit', 'quit'],
  ] as const)('%s runs its action only', (label, action) => {
    const handlers = actions()

    click(labelled(buildTrayMenu({ paused: false, mode: 'dictation' }, handlers), label))

    expect(handlers[action]).toHaveBeenCalledOnce()
    const calls = Object.values(handlers).flatMap((handler) => handler.mock.calls)
    expect(calls).toHaveLength(1)
  })

  it('offers to resume while paused', () => {
    const menu = buildTrayMenu({ paused: true, mode: 'dictation' }, actions())

    expect(labelled(menu, 'Resume hotkey')).toBeTruthy()
  })
})

describe('createTrayController', () => {
  function setup({ dark = false } = {}) {
    const listeners = new Map<string, () => void>()
    const tray = {
      setImage: vi.fn(),
      setToolTip: vi.fn(),
      setContextMenu: vi.fn(),
      on: vi.fn((event: string, listener: () => void) => listeners.set(event, listener)),
      destroy: vi.fn(),
    }
    const theme = {
      shouldUseDarkColorsForSystemIntegratedUI: dark,
      on: vi.fn((_event: string, listener: () => void) => listeners.set('theme', listener)),
      removeListener: vi.fn(),
    }
    const createTray = vi.fn(() => tray)
    const handlers = {
      open: vi.fn(),
      openSettings: vi.fn(),
      onPauseChange: vi.fn(),
      startListening: vi.fn(),
      quit: vi.fn(),
      setMode: vi.fn(),
      getMode: vi.fn((): ModeId => 'dictation'),
    }
    const controller = createTrayController({
      createTray: createTray as unknown as TrayDeps['createTray'],
      buildMenu: (template) => template,
      theme: theme as unknown as TrayDeps['theme'],
      icons: { onLight: 'light.ico', onDark: 'dark.ico' },
      ...handlers,
    })
    const menu = () =>
      tray.setContextMenu.mock.calls.at(-1)?.[0] as ReturnType<typeof buildTrayMenu>
    return { controller, createTray, tray, theme, listeners, handlers, menu }
  }

  it.each([
    [false, 'light.ico'],
    [true, 'dark.ico'],
  ])('starts with the icon for a dark taskbar: %s', (dark, icon) => {
    expect(setup({ dark }).createTray).toHaveBeenCalledWith(icon)
  })

  it('changes the icon when the system theme changes', () => {
    const { tray, theme, listeners } = setup()

    theme.shouldUseDarkColorsForSystemIntegratedUI = true
    listeners.get('theme')?.()

    expect(tray.setImage).toHaveBeenLastCalledWith('dark.ico')
  })

  it('opens the main window on double-click', () => {
    const { listeners, handlers } = setup()

    listeners.get('double-click')?.()

    expect(handlers.open).toHaveBeenCalledOnce()
  })

  it('shows Running or Paused in the tooltip and menu', () => {
    const { controller, tray, menu, handlers } = setup()
    expect(tray.setToolTip).toHaveBeenLastCalledWith('Kothon: Running')

    click(labelled(menu(), 'Pause hotkey'))
    expect(controller.isPaused()).toBe(true)
    expect(handlers.onPauseChange).toHaveBeenLastCalledWith(true)
    expect(tray.setToolTip).toHaveBeenLastCalledWith('Kothon: Paused')

    click(labelled(menu(), 'Resume hotkey'))
    expect(controller.isPaused()).toBe(false)
    expect(tray.setToolTip).toHaveBeenLastCalledWith('Kothon: Running')
  })

  it('marks the new mode after a refresh', () => {
    const { controller, handlers, menu } = setup()
    handlers.getMode.mockReturnValue('translate')

    controller.refresh()

    const modes = labelled(menu(), 'Mode').submenu as ReturnType<typeof buildTrayMenu>
    expect(labelled(modes, 'Translate').checked).toBe(true)
  })

  it('removes the icon and listener on destroy', () => {
    const { controller, tray, theme } = setup()

    controller.destroy()

    expect(tray.destroy).toHaveBeenCalled()
    expect(theme.removeListener).toHaveBeenCalledWith('updated', expect.any(Function))
  })
})

describe('debug recording item', () => {
  it('is listed only when the build offers it', () => {
    const saveRecording = vi.fn()

    const menu = buildTrayMenu(
      { paused: false, mode: 'dictation' },
      { ...actions(), saveRecording },
    )
    click(labelled(menu, 'Debug: save last recording'))

    expect(saveRecording).toHaveBeenCalledOnce()
  })
})
