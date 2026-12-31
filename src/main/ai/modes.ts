import type { ModeId } from '@shared/modes'
import type { Settings } from '@shared/schemas'
import { z } from 'zod'
import type { AiClient } from './client'
import * as banglaEnglish from './prompts/bangla-english'
import * as professional from './prompts/professional'
import * as smartEnglish from './prompts/smart-english'
import { transcriptBlock } from './prompts/transcript'
import * as translate from './prompts/translate'

export type ModeOptions = Pick<Settings, 'translateTarget' | 'professionalTone'>

export interface ModePrompt {
  VERSION: string
  system: (options: ModeOptions) => string
}

export interface Mode {
  /** What the mode works on. Selected text and clipboard modes come later. */
  input: 'transcript'
  /** Missing: the transcript is used as it is, with no AI call. */
  prompt?: ModePrompt
}

export const MODES: Record<ModeId, Mode> = {
  dictation: { input: 'transcript' },
  'smart-english': { input: 'transcript', prompt: smartEnglish },
  professional: { input: 'transcript', prompt: professional },
  'bangla-english': { input: 'transcript', prompt: banglaEnglish },
  translate: { input: 'transcript', prompt: translate },
}

const answerSchema = z.strictObject({ text: z.string().trim().min(1) })

/** Turns a transcript into the mode's final text. One AI request; throws if it fails. */
export async function runMode(
  ai: AiClient,
  prompt: ModePrompt,
  transcript: string,
  options: ModeOptions,
  signal: AbortSignal,
): Promise<string> {
  const answer = await ai.generate({
    system: prompt.system(options),
    input: transcriptBlock(transcript),
    schema: answerSchema,
    signal,
  })
  return answer.text
}
