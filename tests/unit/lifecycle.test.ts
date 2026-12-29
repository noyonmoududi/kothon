import { describe, expect, it, vi } from 'vitest'
import { createLifecycle } from '../../src/main/lifecycle'

type Listener = (...args: unknown[]) => void

function setup({ hasLock = true } = {}) {
  const listeners = new Map<string, Listener>()
  const app = {
    requestSingleInstanceLock: vi.fn(() => hasLock),
    quit: vi.fn(),
    whenReady: vi.fn(() => Promise.resolve()),
    on: vi.fn((event: string, listener: Listener) => listeners.set(event, listener)),
  }
  const window = {
    destroyed: false,
    minimized: false,
    isDestroyed: () => window.destroyed,
    isMinimized: () => window.minimized,
    restore: vi.fn(),
    show: vi.fn(),
    focus: vi.fn(),
  }
  const createWindow = vi.fn(() => {
    window.destroyed = false
    return window
  })
  const onReady = vi.fn()
  const log = { error: vi.fn() }
  const lifecycle = createLifecycle(
    app as unknown as Parameters<typeof createLifecycle>[0],
    createWindow,
    log,
  )
  const emit = (event: string, ...args: unknown[]) => listeners.get(event)?.(...args)
  const secondLaunch = (...argv: string[]) => emit('second-instance', {}, argv)
  const start = async (...argv: string[]) => {
    lifecycle.start(argv, onReady)
    await Promise.resolve()
  }
  return {
    log,
    app,
    window,
    createWindow,
    onReady,
    lifecycle,
    listeners,
    emit,
    secondLaunch,
    start,
  }
}

describe('createLifecycle', () => {
  it('quits a second instance without starting anything', async () => {
    const { app, createWindow, onReady, listeners, start } = setup({ hasLock: false })

    await start('kothon.exe')

    expect(app.quit).toHaveBeenCalledOnce()
    expect(app.whenReady).not.toHaveBeenCalled()
    expect(onReady).not.toHaveBeenCalled()
    expect(createWindow).not.toHaveBeenCalled()
    expect(listeners.size).toBe(0)
  })

  it('opens the main window on a normal start', async () => {
    const { createWindow, onReady, window, start } = setup()

    await start('kothon.exe')

    expect(onReady).toHaveBeenCalledOnce()
    expect(createWindow).toHaveBeenCalledOnce()
    expect(window.show).toHaveBeenCalled()
  })

  it('shows no window when started with --hidden', async () => {
    const { createWindow, onReady, start } = setup()

    await start('kothon.exe', '--hidden')

    expect(onReady).toHaveBeenCalledOnce()
    expect(createWindow).not.toHaveBeenCalled()
  })

  it('shows and focuses the existing window on a second launch', async () => {
    const { createWindow, window, start, secondLaunch } = setup()
    await start('kothon.exe')
    window.show.mockClear()
    window.focus.mockClear()

    secondLaunch('kothon.exe')

    expect(createWindow).toHaveBeenCalledOnce()
    expect(window.restore).not.toHaveBeenCalled()
    expect(window.show).toHaveBeenCalledOnce()
    expect(window.focus).toHaveBeenCalledOnce()
  })

  it('restores a minimized window on a second launch', async () => {
    const { window, start, secondLaunch } = setup()
    await start('kothon.exe')
    window.minimized = true

    secondLaunch('kothon.exe')

    expect(window.restore).toHaveBeenCalledOnce()
  })

  it('creates a window on a second launch after a hidden start', async () => {
    const { createWindow, window, start, secondLaunch } = setup()
    await start('kothon.exe', '--hidden')

    secondLaunch('kothon.exe')

    expect(createWindow).toHaveBeenCalledOnce()
    expect(window.focus).toHaveBeenCalled()
  })

  it('creates a new window when the old one was closed', async () => {
    const { createWindow, window, start, secondLaunch } = setup()
    await start('kothon.exe')
    window.destroyed = true

    secondLaunch('kothon.exe')

    expect(createWindow).toHaveBeenCalledTimes(2)
  })

  it('stays quiet when the second launch is hidden', async () => {
    const { createWindow, start, secondLaunch } = setup()
    await start('kothon.exe', '--hidden')

    secondLaunch('kothon.exe', '--hidden')

    expect(createWindow).not.toHaveBeenCalled()
  })

  it('stays alive when all windows are closed', async () => {
    const { app, listeners, emit, start } = setup()
    await start('kothon.exe')

    expect(listeners.has('window-all-closed')).toBe(true)
    emit('window-all-closed')

    expect(app.quit).not.toHaveBeenCalled()
  })

  it('runs every before-quit hook once, even when one fails', async () => {
    const { log, lifecycle, emit, start } = setup()
    const failing = vi.fn(() => {
      throw new Error('boom')
    })
    const next = vi.fn()
    lifecycle.onBeforeQuit(failing)
    lifecycle.onBeforeQuit(next)
    await start('kothon.exe')

    emit('before-quit')
    emit('before-quit')

    expect(failing).toHaveBeenCalledOnce()
    expect(next).toHaveBeenCalledOnce()
    expect(log.error).toHaveBeenCalledOnce()
  })
})
