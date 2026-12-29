---
id: P04-F01
title: Secrets service
phase: "04"
status: todo
depends: [P01-F04]
---

# P04-F01: Secrets service

**Goal:** API keys are stored encrypted with the Windows user account and used only in main.

**See:** `.claude/rules/security.md`, architecture 7

## Tasks
- Wrap `safeStorage` (DPAPI): encrypt on save, decrypt only inside provider calls. Store only the encrypted blob.
- If encryption is unavailable, refuse to save and explain.
- IPC exposes only `hasKey`, `setKey`, `deleteKey` and a masked tail of 4 characters. Never the key.

## Acceptance criteria
- [ ] The database file contains no plaintext key.
- [ ] No IPC channel returns a key.
- [ ] Deleting a key removes the blob.

## Tests
- Tests with a fake `safeStorage`.
- A test that greps the database and logs for the test key.
