---
id: P07-F01
title: Gemini Live session service
phase: "07"
status: todo
depends: [P04-F03]
evals: [EV-09]
---

# P07-F01: Gemini Live session service

**Goal:** A reliable streaming session to Gemini Live owned by the main process.

**See:** architecture 6.6

## Tasks
- Read the current Live API docs. Session lifecycle: connect, stream, close, reconnect with backoff.
- Session config from settings (model, voice, system prompt per mode).
- Cleanup of sockets and timers. Local-only mode blocks it.

## Acceptance criteria
- [ ] A session opens, streams and closes cleanly.
- [ ] A dropped connection reconnects or fails with a clear message.
- [ ] No leaked timers after close.

## Tests
- Session tests with a fake socket.

## AI evals
Add cases and suite for EV-09, run `/ai-eval`. Not done until every hard gate passes.
