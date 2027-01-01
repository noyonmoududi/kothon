---
id: P00-F03
title: shadcn/ui design system and tokens
phase: "00"
status: done
depends: [P00-F01]
---

# P00-F03: shadcn/ui design system and tokens

**Goal:** Tailwind v4 and shadcn/ui configured with the Kothon tokens, light and dark themes, and a dev-only component gallery.

**See:** SPEC 5, `.claude/rules/frontend.md`

## Tasks
- Tailwind CSS v4 and shadcn/ui init (`components.json`, zinc base). Add the components listed in SPEC section 5 with the CLI.
- Write the tokens into `globals.css` for light and dark, including `--brand`, `--brand-foreground`, `--brand-deep`, `--brand-accent`.
- Bundle Inter Variable with `@fontsource-variable/inter`. Use `lucide-react` and sonner.
- Dev-only route `#/dev/ui` that shows every component, the logo and the color tokens.

## Acceptance criteria
- [x] The gallery shows every component in light and dark.
- [x] Fonts load with no network.
- [x] A lint rule or test fails on hard-coded hex colors in `src/renderer`.

## Tests
- A test that scans `src/renderer` for hard-coded colors.
- Visual check recorded in the phase manual checks.

## Notes
- Packages added (dev, Vite bundles them): tailwindcss and @tailwindcss/vite 4.3.5, shadcn 4.24.1, radix-ui 1.10.1, class-variance-authority 0.7.1, cn 0.5.2, cmdk 1.1.1, tw-animate-css 1.5.0, lucide-react 1.96.0, sonner 2.0.8, @fontsource-variable/inter 6.0.1.
- shadcn style `radix-nova`, zinc tokens. `tsconfig.json` exists so the CLI can resolve aliases; `cn` lives in `lib/cn.ts`. `input-group` came in with `command`.
- shadcn files changed: Prettier formatting; `sonner.tsx` uses `lib/theme.ts` instead of `next-themes`; `lib/hooks/use-mobile.ts` rewritten to pass the React hooks lint rule.
- The CSP stays strict. Radix and Sonner `<style>` injections are refused and log a console violation; the rules that matter are repeated in `globals.css`. Check this again when adding a Radix component.
- The gallery is built by the dev server and `test:e2e` (`--mode e2e`) only.
- The theme override is not persisted until Settings exists.
- 2026-12-29 checks: `typecheck`, `lint`, `test` (18), `test:e2e` (3) passed. Light and dark screenshots reviewed. `npm run dev` not run.
