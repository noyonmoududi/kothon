import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseEnv } from 'node:util'
import type { App } from 'electron'

/**
 * The developer's own key from `.env`, for running from source only. An installed app never
 * reads the file. TODO(P04-F02): stored keys take over.
 */
export function readDevKey(
  app: Pick<App, 'isPackaged' | 'getAppPath'>,
  name: string,
  read: (path: string) => string = (path) => readFileSync(path, 'utf8'),
): string | undefined {
  if (app.isPackaged) return undefined
  try {
    return parseEnv(read(join(app.getAppPath(), '.env')))[name] || undefined
  } catch {
    return undefined
  }
}
