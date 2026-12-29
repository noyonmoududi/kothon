import { z } from 'zod'

/** What the overlay shows. `null` means it is hidden and holds no text. */
export const overlayViewSchema = z
  .strictObject({
    state: z.enum(['listening', 'processing', 'done', 'error']),
    message: z.string().max(200).optional(),
  })
  .nullable()

export type OverlayView = z.infer<typeof overlayViewSchema>
