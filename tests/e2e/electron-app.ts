import { spawn } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron as electron } from '@playwright/test'

const electronPath = createRequire(import.meta.url)('electron') as string

/**
 * Starts the built app on its own temporary profile, so the single-instance lock of a
 * Kothon that is already running on this machine cannot affect the test.
 */
export async function launchApp(...extraArgs: string[]) {
  const profile = await mkdtemp(join(tmpdir(), 'kothon-e2e-'))
  // The fake device beeps, so no test ever records the real microphone.
  const args = ['.', `--user-data-dir=${profile}`, '--use-fake-device-for-media-stream']
  // Playwright forces a light color scheme unless told not to, which would hide the theme.
  const start = () => electron.launch({ args: [...args, ...extraArgs], colorScheme: null })
  let app = await start()

  return {
    app,
    profile,
    /** Quits and starts again on the same profile. Resolves with the new app. */
    async restart() {
      await app.close()
      app = await start()
      return app
    },
    /** Launches Kothon again on the same profile and resolves with its exit code. */
    launchAgain: () =>
      new Promise<number | null>((resolve, reject) => {
        const second = spawn(electronPath, args, { stdio: 'ignore', timeout: 15_000 })
        second.on('error', reject)
        second.on('exit', resolve)
      }),
    async close() {
      await app.close()
      await rm(profile, { recursive: true, force: true, maxRetries: 5 })
    },
  }
}
