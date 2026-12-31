---
id: P04-F01
title: Secrets service
phase: "04"
status: done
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
- [x] The database file contains no plaintext key.
- [x] No IPC channel returns a key.
- [x] Deleting a key removes the blob.

## Tests
- Tests with a fake `safeStorage`.
- A test that greps the database and logs for the test key.

## Notes
- Uses the async `safeStorage` API (the sync one is deprecated in Electron 45). No new packages.
- Migration 005 adds `providers` with `id` and `encrypted_key` only. P04-F02 adds its other columns and makes the speech providers use stored keys through `secrets.getKey`.
- The masked tail is decrypted on demand in main, so nothing but the blob is stored. Keys under 8 characters are rejected.
