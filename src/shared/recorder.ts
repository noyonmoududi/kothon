import { z } from 'zod'
import { audioInputSchema } from './audio-input'
import { MAX_RECORDING_MS } from './constants'
import { AUDIO_SAMPLE_RATE, WAV_HEADER_BYTES } from './wav'

/** Main tells the overlay when to record. The id ties the audio to one dictation. */
export const recorderCommandSchema = z.strictObject({
  type: z.enum(['start', 'stop', 'cancel', 'pause', 'resume']),
  id: z.int().positive(),
  /** Sent with `start`, so a changed setting applies to the next recording. */
  input: audioInputSchema.optional(),
})

export type RecorderCommand = z.infer<typeof recorderCommandSchema>

/** The length limit as bytes of 16-bit audio, with a few seconds of slack for a late stop. */
export const MAX_RECORDING_BYTES =
  WAV_HEADER_BYTES + ((MAX_RECORDING_MS + 5000) / 1000) * AUDIO_SAMPLE_RATE * 2

export const recordingCompleteSchema = z.strictObject({
  id: z.int().positive(),
  audio: z
    .instanceof(ArrayBuffer)
    .refine((audio) => audio.byteLength >= WAV_HEADER_BYTES)
    .refine((audio) => audio.byteLength <= MAX_RECORDING_BYTES),
  /** The chosen microphone was not there, so the default one was used. */
  usedDefaultMicrophone: z.boolean().optional(),
})

export const recordingFailedSchema = z.strictObject({
  id: z.int().positive(),
  reason: z.enum(['permission-denied', 'no-device', 'device-lost', 'unknown']),
})

export type RecordingFailure = z.infer<typeof recordingFailedSchema>['reason']
