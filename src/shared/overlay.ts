import { z } from 'zod'

/** What the overlay shows. `null` means it is hidden and holds no text. */
export const overlayViewSchema = z
  .strictObject({
    state: z.enum(['listening', 'processing', 'done', 'error']),
    message: z.string().max(200).optional(),
    /** The message needs reading, so it stays longer. */
    notice: z.boolean().optional(),
    /** Something went wrong, so it shows even when the overlay is turned off. */
    urgent: z.boolean().optional(),
    /** Offers the Retry button. */
    retry: z.boolean().optional(),
    language: z.string().max(40).optional(),
    provider: z.string().max(40).optional(),
  })
  .nullable()

export type OverlayView = z.infer<typeof overlayViewSchema>

/** The buttons of the overlay. `cancel` also dismisses an error. */
export const overlayActionSchema = z.strictObject({ action: z.enum(['retry', 'cancel']) })

export type OverlayAction = z.infer<typeof overlayActionSchema>['action']
