import { z } from 'zod'

export const providerIdSchema = z.string().regex(/^[a-z0-9-]{1,40}$/)

/** Printable ASCII without spaces. Anything else came along with a paste, and no header takes it. */
export const isKeyText = (key: string): boolean => /^[\x21-\x7e]+$/.test(key)

/** At least 8 characters, so the masked tail never shows most of a key. */
export const apiKeySchema = z.string().trim().min(8).max(512).refine(isKeyText)

/** All a renderer may ever know about a stored key. */
export const keyStatusSchema = z.strictObject({
  hasKey: z.boolean(),
  /** Missing when there is no key, or the stored one can no longer be decrypted. */
  last4: z.string().length(4).optional(),
})
export type KeyStatus = z.infer<typeof keyStatusSchema>

export const setKeyResultSchema = z.discriminatedUnion('saved', [
  z.strictObject({ saved: z.literal(true), status: keyStatusSchema }),
  z.strictObject({ saved: z.literal(false), explanation: z.string() }),
])
export type SetKeyResult = z.infer<typeof setKeyResultSchema>
