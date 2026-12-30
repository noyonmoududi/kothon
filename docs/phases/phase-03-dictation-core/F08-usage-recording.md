---
id: P03-F08
title: Usage recording
phase: "03"
status: done
depends: [P03-F01]
---

# P03-F08: Usage recording

**Goal:** Every provider call is recorded without content so statistics and quotas can be built later.

**See:** architecture 6.1 and 7

## Tasks
- One shared wrapper around provider and AI calls writing `usage_events` (provider, model, kind, tokens or seconds, ok, latency).
- Never store audio, text or keys.
- A repo with aggregate queries by day and provider for later phases.

## Acceptance criteria
- [x] Every dictation produces usage rows with the right provider and result.
- [x] No content is stored in `usage_events`.

## Tests
- Wrapper tests including the failure path.

## Notes
- The wrapper is `trackUsage` in `providers/usage.ts`; `withUsage` applies it to a speech provider. Text AI calls (P05) use `trackUsage` with `tokens`.
- One row per call, including failed, timed-out and cancelled ones, and connection tests. Migration `003_usage_events.sql`, repo and daily totals in `db/repos/usage.ts`. No new packages.
- The EV suites call providers directly, so evals are not counted.
