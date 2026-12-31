import { z } from 'zod'

/** The chosen microphone. The label finds it again if Chromium gives it a new id. */
export const microphoneSchema = z.strictObject({
  id: z.string().min(1).max(500),
  label: z.string().max(200),
})
export type Microphone = z.infer<typeof microphoneSchema>

/** How to open the microphone. `null` follows the system default. */
export const audioInputSchema = z.strictObject({
  microphone: microphoneSchema.nullable(),
  echoCancellation: z.boolean(),
})
export type AudioInput = z.infer<typeof audioInputSchema>

/** The real inputs. Chromium's `default` and `communications` entries only repeat one of them. */
export function listMicrophones(
  devices: readonly { kind: string; deviceId: string; label: string }[],
): Microphone[] {
  return devices
    .filter(
      ({ kind, deviceId }) =>
        kind === 'audioinput' && !['', 'default', 'communications'].includes(deviceId),
    )
    .map(({ deviceId, label }) => ({ id: deviceId, label: label.slice(0, 200) }))
}

/** The connected device that is the chosen one, or undefined if it is not there. */
export function findMicrophone(
  connected: readonly Microphone[],
  chosen: Microphone,
): Microphone | undefined {
  return (
    connected.find(({ id }) => id === chosen.id) ??
    connected.find(({ label }) => label !== '' && label === chosen.label)
  )
}
