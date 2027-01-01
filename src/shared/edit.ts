import { z } from 'zod'
import { MAX_INSTRUCTION_LENGTH } from './constants'

/** What the edit popup shows. */
export const editViewSchema = z.strictObject({
  /** `unavailable`: there is no text to edit, and `message` says why. */
  state: z.enum(['ready', 'listening', 'transcribing', 'rewriting', 'unavailable']),
  /** The selected text, unchanged. */
  selection: z.string(),
  /** The last prompt that was run or spoken. */
  instruction: z.string(),
  /** Counts spoken prompts, so the popup knows when to put `instruction` in its text box. */
  spoken: z.int().nonnegative(),
  /** The new text. Only this can replace the selection. */
  result: z.string().optional(),
  message: z.string().max(200).optional(),
})

export type EditView = z.infer<typeof editViewSchema>

/** `listen` starts and stops the microphone. `replace` confirms the result on screen. */
export const editActionSchema = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('run'),
    instruction: z.string().trim().min(1).max(MAX_INSTRUCTION_LENGTH),
  }),
  z.strictObject({ action: z.enum(['listen', 'copy', 'replace', 'cancel']) }),
])

export type EditAction = z.infer<typeof editActionSchema>

/** Ready-made prompts. They run like typed ones. */
export const EDIT_PRESETS = [
  { label: 'Fix grammar', instruction: 'Fix the grammar, spelling and punctuation.' },
  { label: 'Improve', instruction: 'Make it clear and natural, and keep the meaning.' },
  { label: 'Professional', instruction: 'Rewrite it in a polite, professional tone.' },
  { label: 'Shorter', instruction: 'Make it shorter and keep the key points.' },
  { label: 'Summarize', instruction: 'Summarize it in a few short sentences.' },
  { label: 'To English', instruction: 'Translate it into natural English.' },
  { label: 'To Bangla', instruction: 'Translate it into natural Bangla, in Bangla script.' },
] as const
