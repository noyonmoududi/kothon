import { z } from 'zod'

/** Main tells the overlay when to record. The id ties the audio to one dictation. */
export const recorderCommandSchema = z.strictObject({
  type: z.enum(['start', 'stop', 'cancel']),
  id: z.int().positive(),
})

export type RecorderCommand = z.infer<typeof recorderCommandSchema>
