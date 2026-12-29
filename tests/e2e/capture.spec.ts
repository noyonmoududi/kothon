import { expect, test } from '@playwright/test'
import { uIOhook, UiohookKey } from 'uiohook-napi'
import { launchApp } from './electron-app'
import { overlayPage, waitForHotkey } from './kothon-test'

const pressHotkey = () => uIOhook.keyTap(UiohookKey.Space, [UiohookKey.Ctrl, UiohookKey.Shift])

interface Probe {
  tracks: MediaStreamTrack[]
}

test('the hotkey starts and stops the microphone, and the waveform moves', async () => {
  const kothon = await launchApp()
  try {
    const overlay = await overlayPage(kothon.app)
    await expect(overlay.getByRole('status')).toBeAttached()
    await waitForHotkey(kothon.app)
    // Stop here if the fake device is not in effect: the real microphone stays closed.
    const microphones = await overlay.evaluate(async () =>
      (await navigator.mediaDevices.enumerateDevices())
        .filter((device) => device.kind === 'audioinput')
        .map((device) => device.label),
    )
    expect(microphones.length).toBeGreaterThan(0)
    expect(microphones.filter((label) => !label.startsWith('Fake'))).toEqual([])
    await overlay.evaluate(() => {
      const probe: Probe = { tracks: [] }
      Object.assign(window, { probe })
      const open = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
      navigator.mediaDevices.getUserMedia = async (constraints) => {
        const stream = await open(constraints)
        probe.tracks.push(...stream.getAudioTracks())
        return stream
      }
    })
    const tracks = () =>
      overlay.evaluate(() =>
        (window as unknown as { probe: Probe }).probe.tracks.map((track) => track.readyState),
      )
    // Height in pixels of the tallest bar. Silence draws 2.
    const tallestBar = () =>
      overlay.evaluate(() => {
        const canvas = document.querySelector('canvas')
        const context = canvas?.getContext('2d')
        if (!canvas || !context) return 0
        const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
        let rows = 0
        for (let row = 0; row < canvas.height; row++) {
          const start = row * canvas.width * 4
          if (data.subarray(start, start + canvas.width * 4).some((value) => value > 0)) rows++
        }
        return rows
      })

    pressHotkey()
    await expect.poll(tracks).toEqual(['live'])
    // The fake microphone beeps once a second.
    await expect.poll(tallestBar, { timeout: 8000, intervals: [50] }).toBeGreaterThan(6)
    await overlay.screenshot({ path: 'test-results/overlay-waveform.png', omitBackground: true })

    pressHotkey()
    await expect.poll(tracks).toEqual(['ended'])
    await expect(overlay.locator('canvas')).toHaveCount(0)
  } finally {
    await kothon.close()
  }
})
