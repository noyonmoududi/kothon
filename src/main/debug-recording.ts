import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'

export const DEBUG_RECORDING_FILE = 'kothon-last-recording.wav'

/**
 * The only place audio reaches the disk. Offered in development builds, to check by ear
 * what was recorded. Resolves with the file's path, or `undefined` if there is nothing.
 */
export async function saveDebugRecording(
  audio: ArrayBuffer | undefined,
  directory: string,
): Promise<string | undefined> {
  if (!audio) return undefined
  const path = join(directory, DEBUG_RECORDING_FILE)
  await writeFile(path, new Uint8Array(audio))
  return path
}
