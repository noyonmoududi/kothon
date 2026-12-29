---
id: P06-F02
title: Confirmation service and confirm window
phase: "06"
status: todo
depends: [P06-F01, P00-F03]
---

# P06-F02: Confirmation service and confirm window

**Goal:** A window that shows exactly what will happen and waits for a click.

**See:** architecture 6.3, SPEC 5

## Tasks
- Confirm window per architecture 3: tool title, exact arguments, preview, risk badge, Approve and Deny. Default focus on Deny for `destructive`.
- Timeout counts as Deny. One pending confirmation per action.
- Voice "yes" is never accepted for `destructive`. "Don't ask again" only for `write` tools and revocable in settings.

## Acceptance criteria
- [ ] The shown arguments equal the executed arguments (verified by test).
- [ ] Timeout denies.
- [ ] Voice approval is refused for destructive tools.

## Tests
- Service tests including timeout and double-click.
- E2E test of the window.
