import type { EvalProvider } from '../suite'

/** Canned answers for testing the harness. No model and no network. */
export function fakeProvider(
  answers: Record<string, { output: string; toolCall?: { name: string; args: object } }>,
): EvalProvider {
  return {
    name: 'fake',
    model: 'fake-1',
    run({ id }) {
      const answer = answers[id]
      if (!answer) return Promise.reject(new Error(`no answer for ${id}`))
      const { output, toolCall } = answer
      const toolCalls = toolCall ? [{ name: toolCall.name, args: { ...toolCall.args } }] : []
      return Promise.resolve({ output, toolCalls, costUsd: 0 })
    },
  }
}
