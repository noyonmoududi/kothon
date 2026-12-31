import { z } from 'zod'
import { HISTORY_MAX_LIMIT, HISTORY_QUERY_MAX_LENGTH } from './constants'

/** A dictation as it is saved. */
export const newDictationSchema = z.strictObject({
  text: z.string().min(1),
  /** What the provider answered, before punctuation. */
  rawText: z.string(),
  lang: z.enum(['en', 'bn']).optional(),
  mode: z.string().min(1),
  providerId: z.string().min(1),
  source: z.enum(['hotkey', 'file', 'command']),
  fileName: z.string().optional(),
})

export const dictationSchema = newDictationSchema.extend({
  id: z.int().positive(),
  /** ISO 8601, UTC. */
  createdAt: z.string(),
  /** The provider's current name. Missing once it has been removed. */
  providerName: z.string().optional(),
})

export const historyRequestSchema = z.strictObject({
  query: z.string().max(HISTORY_QUERY_MAX_LENGTH),
  limit: z.int().min(1).max(HISTORY_MAX_LIMIT),
})

export const historyPageSchema = z.strictObject({
  items: z.array(dictationSchema),
  /** How many match the search, also beyond the limit. */
  total: z.int().nonnegative(),
})

export const dictationIdSchema = z.strictObject({ id: z.int().positive() })

export type NewDictation = z.infer<typeof newDictationSchema>
export type Dictation = z.infer<typeof dictationSchema>
export type HistoryRequest = z.infer<typeof historyRequestSchema>
export type HistoryPage = z.infer<typeof historyPageSchema>
