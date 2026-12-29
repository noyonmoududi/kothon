---
id: P12-F09
title: Installer and release
phase: "12"
status: todo
depends: [P12-F05, P12-F06, P12-F07, P12-F08]
---

# P12-F09: Installer and release

**Goal:** A signed, updatable Windows installer.

## Tasks
- electron-builder NSIS per-user installer with the generated icons. Ask the user about the code-signing certificate first (SPEC 8).
- Update channel decision and auto-update only if the user approves. No telemetry.
- Release checklist, changelog and a clean-VM install test.

## Acceptance criteria
- [ ] Install, upgrade and uninstall are clean on a fresh VM.
- [ ] The installer is signed or the unsigned state is documented.

## Tests
- Clean-VM manual run recorded in the phase README.
