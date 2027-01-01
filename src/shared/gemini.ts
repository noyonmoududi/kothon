import { z } from 'zod'

/** Why a call to Gemini failed. */
export const failureKindSchema = z.enum([
  'no_key',
  'timeout',
  'auth',
  'model',
  'rate_limit',
  'cancelled',
  'unknown',
])
export type FailureKind = z.infer<typeof failureKindSchema>

export const connectionTestSchema = z.discriminatedUnion('ok', [
  z.strictObject({ ok: z.literal(true) }),
  z.strictObject({ ok: z.literal(false), reason: failureKindSchema }),
])
export type ConnectionTest = z.infer<typeof connectionTestSchema>
