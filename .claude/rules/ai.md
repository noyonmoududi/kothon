---
paths:
  - "src/main/ai/**"
  - "src/main/providers/**"
  - "src/main/live/**"
  - "src/main/agent/**"
  - "src/main/rag/**"
  - "evals/**"
---

# AI rules

Quality gates and suites are in `docs/ai-eval.md`. Designs are in `docs/architecture.md` sections 6.1, 6.2 and 8.

- All model calls go through `src/main/ai/client.ts`, a provider class, or the live session, so timeouts, usage recording and the offline guard always apply.
- Prompts are versioned files in `src/main/ai/prompts/` with a `VERSION` string. Changing a prompt means bumping the version and re-running the affected eval suites.
- A cleanup, translation or rewrite prompt returns the final text only. It preserves names, numbers and dates, and adds nothing the user did not say.
- Structured output (intents, plans, summaries, memories) is validated with Zod. Malformed output is handled, never trusted or retried forever (max 1 retry).
- Untrusted text goes in clearly delimited blocks inside the user turn, never in the system prompt. Say in the prompt that it is data.
- The model never decides permissions. Tool calls are validated against the registry and risk policy in code, whatever the model returns.
- Models and prompts are never tuned to pass a test case. Never weaken a dataset to make a suite pass. Add cases freely.
- A feature with `evals:` in its frontmatter is not done until its suites have a recorded run in `docs/ai-eval.md` section 6 that passes every hard gate.
- No real personal data, real keys or other people's voices in datasets.
