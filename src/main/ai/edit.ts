import { EDIT_AI_TIMEOUT_MS } from '@shared/constants'
import { z } from 'zod'
import type { AiClient } from './client'
import { editInput, system } from './prompts/edit'

const answerSchema = z.strictObject({ text: z.string().trim().min(1) })

/** The selected text, changed as asked. One AI request; throws if it fails. */
export async function runEdit(
  ai: AiClient,
  instruction: string,
  selection: string,
  signal: AbortSignal,
): Promise<string> {
  const text = selection.trim()
  const { text: answer } = await ai.generate({
    system: system(),
    input: editInput(instruction, text),
    schema: answerSchema,
    signal,
    timeoutMs: EDIT_AI_TIMEOUT_MS,
  })
  // A selected line often includes its line break, which a model would drop.
  const start = selection.indexOf(text)
  return selection.slice(0, start) + answer.trim() + selection.slice(start + text.length)
}
