import { z } from 'zod'
import { modelNameSchema } from './model'
import { apiKeySchema, providerIdSchema } from './secrets'

export const BUILTIN_KINDS = ['gemini', 'deepgram', 'openai'] as const
export type BuiltinKind = (typeof BUILTIN_KINDS)[number]

export const providerKindSchema = z.enum([...BUILTIN_KINDS, 'custom'])
export type ProviderKind = z.infer<typeof providerKindSchema>

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]']

/** Where a custom provider lives. The key and audio travel there, so only HTTPS or this PC. */
export const endpointSchema = z
  .string()
  .trim()
  .max(200)
  .refine((value) => {
    // Looked for in the text: a parsed URL does not show an empty query or fragment.
    if (!URL.canParse(value) || /[?#]/.test(value)) return false
    const { protocol, hostname, username, password } = new URL(value)
    const secure = protocol === 'https:' || (protocol === 'http:' && LOCAL_HOSTS.includes(hostname))
    return secure && !username && !password
  })
  .transform((value) => value.replace(/\/+$/, ''))

export const providerViewSchema = z.strictObject({
  id: providerIdSchema,
  kind: providerKindSchema,
  name: z.string(),
  enabled: z.boolean(),
  languages: z.array(z.enum(['en', 'bn'])),
  endpoint: z.string().optional(),
  model: z.string(),
  hasKey: z.boolean(),
  last4: z.string().length(4).optional(),
  /** Running from source only: the developer's `.env` key is used while none is stored. */
  devKey: z.boolean(),
})
export type ProviderView = z.infer<typeof providerViewSchema>

export const providerListSchema = z.array(providerViewSchema)

export const addProviderSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.enum(BUILTIN_KINDS), key: apiKeySchema.optional() }),
  z.strictObject({
    kind: z.literal('custom'),
    name: z.string().trim().min(1).max(40),
    endpoint: endpointSchema,
    model: modelNameSchema,
    key: apiKeySchema,
  }),
])
export type AddProviderRequest = z.input<typeof addProviderSchema>

export const addProviderResultSchema = z.discriminatedUnion('saved', [
  z.strictObject({ saved: z.literal(true), providers: providerListSchema }),
  z.strictObject({ saved: z.literal(false), explanation: z.string() }),
])
export type AddProviderResult = z.infer<typeof addProviderResultSchema>

export const providerTestSchema = z.discriminatedUnion('ok', [
  z.strictObject({ ok: z.literal(true) }),
  z.strictObject({
    ok: z.literal(false),
    reason: z.enum([
      'no_key',
      'timeout',
      'auth',
      'model',
      'rate_limit',
      'unsupported',
      'cancelled',
      'unknown',
    ]),
  }),
])
export type ProviderTest = z.infer<typeof providerTestSchema>
