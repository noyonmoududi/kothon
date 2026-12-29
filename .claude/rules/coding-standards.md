# Coding standards

Always apply. Project layout is in `docs/architecture.md` section 4.

## TypeScript
- Strict mode. No `any` without a comment saying why. No non-null assertions (`!`) on external data.
- Shared types and Zod schemas live in `src/shared/`. Infer types from schemas, never declare both.
- Prefer small pure functions. Side effects (IO, windows, timers) sit at the edges and are injected so they can be faked in tests.
- Name files by what they contain (`fallback.ts`, not `utils.ts`). No catch-all `utils` or `helpers` files.
- No dead code, no commented-out code, no TODO without a feature ID (`// TODO(P05-F02): ...`).

## Errors and failure
- Return typed errors from providers and tools (`architecture` section 8). Never throw across IPC.
- A provider or AI failure must never crash the app and must never lose data. If an AI step fails, insert or return the raw result.
- Every long operation takes an `AbortSignal`. Every timer, stream, listener and child process has an owner that cleans it up.

## Configuration
- Model names, endpoints, limits and timeouts are settings or named constants, never literals in logic.
- Provider code sits behind the interfaces in `src/main/providers/`, one file per provider.

## Dependencies
- Add a package only when the feature needs it. Check it is maintained, check its current docs, pin the version. Say which package you added in the feature file notes.

## Tests
- Vitest for logic (fallback runner, prompt builders, parsers, repos, policy engines). Playwright for Electron smoke and E2E.
- Every acceptance criterion in a feature file needs an automated test, or a written manual check in the phase README. Tests are written with the code, not later.
- Tests never use real keys, real audio of other people, or the network. AI quality is measured by evals, see `.claude/rules/ai.md`.
- Bug fixes add a regression test first. Name it after the bug: `BUG-012 ...`.

## Git
- One feature per commit: `P03-F02: short summary`. Bug fixes: `fix BUG-012: short summary`. Never commit `.env`, keys, audio or `evals/results/`.

## Documentation
- Do not create new documentation files. Update the existing ones: feature file notes, `PROGRESS.md` (through the sync script), `docs/BUGS.md`, `docs/architecture.md` when a design changes.
