import { DEFAULT_SETTINGS } from '@shared/schemas'
import { vi } from 'vitest'

/** jsdom lacks these browser APIs. Returns a switch for the OS color scheme. */
export function stubBrowser() {
  const listeners = new Set<() => void>()
  const media = {
    matches: false,
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  }
  window.matchMedia = () => media as unknown as MediaQueryList
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Element.prototype.scrollIntoView = () => {}
  window.kothon = {
    onOverlayState: vi.fn(() => () => {}),
    onRecorderCommand: vi.fn(() => () => {}),
    completeRecording: vi.fn(),
    failRecording: vi.fn(),
    overlayAction: vi.fn(),
    editAction: vi.fn(),
    onEditView: vi.fn(() => () => {}),
    ping: vi.fn(),
    listHistory: vi.fn(async () => ({ ok: true as const, data: { items: [], total: 0 } })),
    copyDictation: vi.fn(),
    deleteDictation: vi.fn(),
    clearHistory: vi.fn(),
    clearAllData: vi.fn(),
    onHistoryChanged: vi.fn(() => () => {}),
    getSettings: vi.fn(async () => ({ ok: true as const, data: DEFAULT_SETTINGS })),
    updateSettings: vi.fn(),
    setHotkey: vi.fn(),
    setModeHotkey: vi.fn(),
    onSettingsChanged: vi.fn(() => () => {}),
    captureHotkey: vi.fn(),
    listProviders: vi.fn(async () => ({ ok: true as const, data: [] })),
    addProvider: vi.fn(),
    removeProvider: vi.fn(),
    enableProvider: vi.fn(),
    reorderProviders: vi.fn(),
    setProviderModel: vi.fn(),
    testProvider: vi.fn(),
    getKeyStatus: vi.fn(),
    setKey: vi.fn(),
    deleteKey: vi.fn(),
  }

  return {
    setSystemDark(dark: boolean) {
      media.matches = dark
      listeners.forEach((listener) => listener())
    },
  }
}
