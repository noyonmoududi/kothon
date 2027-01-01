import { expect, test } from '@playwright/test'
import { uIOhook, UiohookKey } from 'uiohook-napi'
import { launchApp } from './electron-app'
import { dictationState, mainPage, overlayPage, waitForHotkey } from './kothon-test'

const pressHotkey = () => uIOhook.keyTap(UiohookKey.F9, [UiohookKey.Ctrl])

test('a microphone chosen in Settings is tested there and used by the next recording', async () => {
  const kothon = await launchApp()
  try {
    const page = await mainPage(kothon.app)
    const overlay = await overlayPage(kothon.app)
    await expect(overlay.getByRole('status')).toBeAttached()
    await waitForHotkey(kothon.app)
    await page.evaluate(() => {
      location.hash = '#/settings'
    })
    await page.getByRole('tab', { name: 'Voice' }).click()
    // Stop here if the fake device is not in effect: the real microphone stays closed.
    const labels = await page.evaluate(async () =>
      (await navigator.mediaDevices.enumerateDevices())
        .filter((device) => device.kind === 'audioinput')
        .map((device) => device.label),
    )
    expect(labels.length).toBeGreaterThan(0)
    expect(labels.filter((label) => !label.startsWith('Fake'))).toEqual([])

    await page.getByRole('combobox', { name: 'Microphone' }).click()
    // The first option is the system default. The last is a real (fake) device.
    await page.getByRole('option').last().click()
    await expect(page.getByRole('combobox', { name: 'Microphone' })).toContainText('Fake')

    await page.getByRole('button', { name: 'Test microphone' }).click()
    await expect(page.getByText('Recording. Say something.')).toBeVisible()
    // The fake microphone beeps briefly once a second, so the meter is read on every frame.
    await page.waitForFunction(() => {
      const bar = document.querySelector<HTMLElement>('[data-slot="progress-indicator"]')
      return bar !== null && bar.style.transform !== 'translateX(-100%)'
    })
    await page.getByRole('button', { name: 'Stop and play back' }).click()
    await expect(page.getByText('Playing back')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Test microphone' })).toBeEnabled()

    // The id the main window saved must open the same device in the overlay.
    await overlay.evaluate(() => {
      const open = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
      navigator.mediaDevices.getUserMedia = async (constraints) => {
        const stream = await open(constraints)
        const label = stream.getAudioTracks()[0]?.label
        Object.assign(window, { opened: { constraints, label } })
        return stream
      }
    })
    pressHotkey()
    const opened = () =>
      overlay.evaluate(
        () =>
          (window as unknown as { opened?: { constraints: MediaStreamConstraints; label: string } })
            .opened,
      )
    await expect.poll(opened).toBeTruthy()
    const used = await opened()
    expect(used?.constraints.audio).toMatchObject({ deviceId: { exact: expect.any(String) } })
    expect(used?.label).toBe(labels.at(-1))
    pressHotkey()

    // A microphone that is not connected: the default records, and the result says so.
    await page.evaluate(() =>
      window.kothon.updateSettings({
        microphone: { id: 'unplugged', label: 'Unplugged mic' },
        outputMode: 'clipboard',
      }),
    )
    await kothon.app.evaluate(() => {
      const hooks = globalThis as { kothonTest?: { answer: (answer: { text: string }) => void } }
      hooks.kothonTest?.answer({ text: 'hello' })
    })
    await expect.poll(() => dictationState(kothon.app)).toBe('idle')
    await overlay.waitForTimeout(200) // A press within 30 ms of the last is read as key repeat
    pressHotkey()
    await expect(overlay.getByRole('status')).toContainText('Listening')
    await overlay.waitForTimeout(600)
    pressHotkey()
    await expect(overlay.getByRole('status')).toContainText('the default one was used')
  } finally {
    await kothon.close()
  }
})
