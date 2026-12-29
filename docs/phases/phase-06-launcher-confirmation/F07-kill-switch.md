---
id: P06-F07
title: Kill switch
phase: "06"
status: todo
depends: [P06-F02]
---

# P06-F07: Kill switch

**Goal:** One action stops everything the assistant is doing.

**See:** architecture 8

## Tasks
- Global hotkey and tray item "Stop everything".
- Cancels the running tool via `AbortSignal`, clears queued steps and closes any open confirm window.
- Visible confirmation in the overlay.

## Acceptance criteria
- [ ] The kill switch stops a running test tool within 1 second.
- [ ] Queued steps do not run afterwards.

## Tests
- Cancellation tests with a slow fake tool.
