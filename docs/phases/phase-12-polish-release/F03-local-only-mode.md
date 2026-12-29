---
id: P12-F03
title: Local-only mode and network guard
phase: "12"
status: todo
depends: [P04-F06]
---

# P12-F03: Local-only mode and network guard

**Goal:** A switch that guarantees nothing leaves the machine.

**See:** architecture 6.7

## Tasks
- Central network guard wrapping every outbound call (providers, Live, web search, updates).
- Features that need the cloud are disabled with a reason. A badge shows the mode everywhere.
- A test that fails if any code path calls the network outside the guard.

## Acceptance criteria
- [ ] With Local-only on, a network spy sees 0 requests during a full dictation.
- [ ] The badge is visible on every page and the overlay.

## Tests
- Guard unit tests.
- E2E test with a network spy.
