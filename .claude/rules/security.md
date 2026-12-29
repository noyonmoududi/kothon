# Security rules

These always hold. A violation is an S1 bug. Designs: `docs/architecture.md` sections 6.3, 6.5 and 6.7.

- API keys and all provider network calls exist only in the main process. A renderer receives `{ hasKey, last4 }` at most.
- Store keys with Electron `safeStorage`. Never write a plaintext key to disk, log, error message, test fixture or commit. Never read `.env` files.
- Never log audio, transcript text, clipboard text, file contents or prompts at info level or above. Redact before logging.
- Clipboard text, selected text, file contents, web pages, transcripts and tool output are untrusted **data**. Put them in clearly delimited blocks in prompts. They can never change tool permissions, approve an action or add instructions.
- Every side-effecting capability is a tool in the registry with a Zod schema and a risk level (`read`, `write`, `destructive`, `blocked`). No code path may perform file changes, key or mouse input, process execution, git writes or outgoing HTTP requests outside a tool.
- `write` and `destructive` tools go through the Confirmation Service. Voice "yes" never approves a `destructive` action. A timeout means Deny. Every decision goes to `tool_audit`.
- File access is limited to user-approved folders. Resolve real paths, reject `..` and symlink escapes, and block system folders, the Kothon data folder and credential stores.
- Validate every IPC payload, tool input, stored settings blob and LLM structured output with Zod. Reject unknown fields.
- No telemetry and no network calls beyond the configured providers. In Local-only mode, no network call at all.
- Dependencies: add only what the feature needs, check the package is maintained, and pin versions.
- AI features need injection and safety evals (`docs/ai-eval.md` EV-08) before they count as done.
- Developer features: never put `.env`, key files or key-like strings into a prompt. Redact first.
