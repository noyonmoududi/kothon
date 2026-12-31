import { APP_NAME } from '@shared/constants'
import { MODE_IDS, MODE_NAMES, type ModeId } from '@shared/modes'
import type { Menu, MenuItemConstructorOptions, NativeTheme, Tray } from 'electron'

const TEXT = {
  open: `Open ${APP_NAME}`,
  listen: 'Start listening',
  mode: 'Mode',
  pause: 'Pause hotkey',
  resume: 'Resume hotkey',
  settings: 'Settings',
  quit: 'Quit',
  saveRecording: 'Debug: save last recording',
  running: `${APP_NAME}: Running`,
  paused: `${APP_NAME}: Paused`,
}

interface TrayActions {
  open: () => void
  openSettings: () => void
  togglePause: () => void
  startListening: () => void
  quit: () => void
  setMode: (mode: ModeId) => void
  /** Development builds only. */
  saveRecording?: () => void
}

export function buildTrayMenu(
  { paused, mode }: { paused: boolean; mode: ModeId },
  actions: TrayActions,
): MenuItemConstructorOptions[] {
  return [
    { label: TEXT.open, click: actions.open },
    // Off while paused, as no key would be there to stop it.
    { label: TEXT.listen, enabled: !paused, click: actions.startListening },
    {
      label: TEXT.mode,
      submenu: MODE_IDS.map((id) => ({
        label: MODE_NAMES[id],
        type: 'radio',
        checked: id === mode,
        click: () => actions.setMode(id),
      })),
    },
    { label: paused ? TEXT.resume : TEXT.pause, click: actions.togglePause },
    { label: TEXT.settings, click: actions.openSettings },
    ...(actions.saveRecording ? [{ label: TEXT.saveRecording, click: actions.saveRecording }] : []),
    { type: 'separator' },
    { label: TEXT.quit, click: actions.quit },
  ]
}

export interface TrayDeps {
  createTray: (
    icon: string,
  ) => Pick<Tray, 'setImage' | 'setToolTip' | 'setContextMenu' | 'on' | 'destroy'>
  buildMenu: (template: MenuItemConstructorOptions[]) => Menu | unknown
  theme: Pick<NativeTheme, 'shouldUseDarkColorsForSystemIntegratedUI' | 'on' | 'removeListener'>
  icons: { onLight: string; onDark: string }
  open: () => void
  openSettings: () => void
  onPauseChange: (paused: boolean) => void
  startListening: () => void
  quit: () => void
  getMode: () => ModeId
  setMode: (mode: ModeId) => void
  saveRecording?: () => void
}

export function createTrayController(deps: TrayDeps) {
  let paused = false
  // The taskbar follows the system theme, which can differ from the app theme.
  const icon = () =>
    deps.theme.shouldUseDarkColorsForSystemIntegratedUI ? deps.icons.onDark : deps.icons.onLight
  const tray = deps.createTray(icon())

  function render(): void {
    tray.setToolTip(paused ? TEXT.paused : TEXT.running)
    const template = buildTrayMenu(
      { paused, mode: deps.getMode() },
      {
        open: deps.open,
        openSettings: deps.openSettings,
        startListening: deps.startListening,
        togglePause: () => {
          paused = !paused
          deps.onPauseChange(paused)
          render()
        },
        quit: deps.quit,
        setMode: deps.setMode,
        saveRecording: deps.saveRecording,
      },
    )
    tray.setContextMenu(deps.buildMenu(template) as Menu)
  }

  const onThemeChange = () => tray.setImage(icon())
  deps.theme.on('updated', onThemeChange)
  tray.on('double-click', deps.open)
  render()

  return {
    isPaused: () => paused,
    /** Redraws the menu after the mode changed. */
    refresh: render,
    destroy(): void {
      deps.theme.removeListener('updated', onThemeChange)
      tray.destroy()
    },
  }
}
