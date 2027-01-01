import { z } from 'zod'
import { recordingClockSchema } from './clock'
import { MAX_INSTRUCTION_LENGTH, MAX_QUICK_PROMPT_LABEL } from './constants'

/** A button under the prompt box. It runs like a typed prompt. */
export const quickPromptSchema = z.strictObject({
  label: z.string().trim().min(1).max(MAX_QUICK_PROMPT_LABEL),
  instruction: z.string().trim().min(1).max(MAX_INSTRUCTION_LENGTH),
})

export type QuickPrompt = z.infer<typeof quickPromptSchema>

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
  /** While listening: the recording time, and whether it is paused. */
  clock: recordingClockSchema.optional(),
  /** The ready-made prompts to offer. Left out: the defaults. */
  prompts: z.array(quickPromptSchema).optional(),
})

export type EditView = z.infer<typeof editViewSchema>

/** `listen` starts and stops the microphone. `replace` confirms the result on screen. */
export const editActionSchema = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('run'),
    instruction: z.string().trim().min(1).max(MAX_INSTRUCTION_LENGTH),
  }),
  z.strictObject({
    action: z.enum(['listen', 'copy', 'replace', 'cancel', 'settings', 'pause', 'resume']),
  }),
])

export type EditAction = z.infer<typeof editActionSchema>

/** The ready-made prompts until the user changes them. */
export const EDIT_PRESETS: readonly QuickPrompt[] = [
  { label: 'Fix grammar', instruction: 'Fix the grammar, spelling and punctuation.' },
  { label: 'Improve', instruction: 'Make it clear and natural, and keep the meaning.' },
  { label: 'Professional', instruction: 'Rewrite it in a polite, professional tone.' },
  { label: 'Shorter', instruction: 'Make it shorter and keep the key points.' },
  { label: 'Summarize', instruction: 'Summarize it in a few short sentences.' },
  { label: 'To English', instruction: 'Translate it into natural English.' },
  { label: 'To Bangla', instruction: 'Translate it into natural Bangla, in Bangla script.' },
]
