import { expect, test } from '@playwright/test'
import { uIOhook, UiohookKey } from 'uiohook-napi'
import { launchApp } from './electron-app'
import { mainPage, overlayPage, waitForHotkey } from './kothon-test'

const pressHotkey = () => uIOhook.keyTap(UiohookKey.Space, [UiohookKey.Ctrl, UiohookKey.Shift])

test('the overlay shows bottom center, quickly, without taking focus', async () => {
  const kothon = await launchApp()
  try {
    const main = await mainPage(kothon.app)
    const overlay = await overlayPage(kothon.app)
    await expect(overlay.getByRole('status')).toBeAttached()
    await waitForHotkey(kothon.app)
    await main.bringToFront()
    // Records when "Listening" is first painted.
    await overlay.evaluate(() => {
      const status = document.querySelector('[role="status"]') as HTMLElement
      const seen = window as unknown as { paintedAt?: number }
      new MutationObserver((_records, observer) => {
        if (!status.textContent) return
        observer.disconnect()
        requestAnimationFrame(() => (seen.paintedAt = Date.now()))
      }).observe(status, { childList: true, characterData: true, subtree: true })
    })

    // The budget is for a running app, not for a press while the windows still load.
    await new Promise((resolve) => setTimeout(resolve, 1500))

    const pressedAt = Date.now()
    pressHotkey()
    await expect(overlay.getByRole('status')).toHaveText('Listening')

    const paintedAt = () =>
      overlay.evaluate(() => (window as unknown as { paintedAt?: number }).paintedAt ?? 0)
    await expect.poll(paintedAt).toBeGreaterThan(0)
    const latency = (await paintedAt()) - pressedAt
    console.log(`Overlay latency: ${latency} ms`)
    expect(latency).toBeLessThan(150)

    const windows = await kothon.app.evaluate(({ BrowserWindow, screen }) => {
      const all = BrowserWindow.getAllWindows()
      const isOverlay = (window: Electron.BrowserWindow) =>
        window.webContents.getURL().endsWith('/overlay.html')
      const target = all.find(isOverlay) as Electron.BrowserWindow
      const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea
      return {
        visible: target.isVisible(),
        focusable: target.isFocusable(),
        focused: target.isFocused(),
        onTop: target.isAlwaysOnTop(),
        mainFocused: all.find((window) => !isOverlay(window))?.isFocused(),
        bounds: target.getBounds(),
        area,
      }
    })
    expect(windows).toMatchObject({
      visible: true,
      focusable: false,
      focused: false,
      onTop: true,
      mainFocused: true,
    })
    const { bounds, area } = windows
    // Scaled displays round by a pixel or two.
    expect(Math.abs(bounds.x + bounds.width / 2 - (area.x + area.width / 2))).toBeLessThan(3)
    expect(area.y + area.height - (bounds.y + bounds.height)).toBeLessThan(30)
    await overlay.screenshot({ path: 'test-results/overlay.png', omitBackground: true })

    // Long enough not to count as an accidental tap.
    await new Promise((resolve) => setTimeout(resolve, 500))
    pressHotkey()
    // The mock provider hears nothing here, so nothing is pasted anywhere.
    await expect(overlay.getByRole('status')).toHaveText('Error. No speech was heard.')
  } finally {
    await kothon.close()
  }
})
