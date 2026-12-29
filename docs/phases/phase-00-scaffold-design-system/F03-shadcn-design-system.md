---
id: P00-F03
title: shadcn/ui design system and tokens
phase: "00"
status: todo
depends: [P00-F01]
---

# P00-F03: shadcn/ui design system and tokens

**Goal:** Tailwind v4 and shadcn/ui configured with the Kothon tokens, light and dark themes, and a dev-only component gallery.

**See:** SPEC 5, `.claude/rules/frontend.md`

## Tasks
- Tailwind CSS v4 and shadcn/ui init (`components.json`, zinc base). Add the components listed in SPEC section 5 with the CLI.
- Write the tokens into `globals.css` for light and dark, including `--brand`, `--brand-foreground`, `--accent-cyan`.
- Bundle Inter Variable with `@fontsource-variable/inter`. Use `lucide-react` and sonner.
- Dev-only route `#/dev/ui` that shows every component, the logo and the color tokens.

## Acceptance criteria
- [ ] The gallery shows every component in light and dark.
- [ ] Fonts load with no network.
- [ ] A lint rule or test fails on hard-coded hex colors in `src/renderer`.

## Tests
- A test that scans `src/renderer` for hard-coded colors.
- Visual check recorded in the phase manual checks.
