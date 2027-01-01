---
paths:
  - "src/renderer/**"
---

# Frontend rules

Design is in `docs/SPEC.md` section 5. These rules are the enforceable part.

## Components and styling
- Use **shadcn/ui**, added with the shadcn CLI. Do not hand-write a replacement for a component shadcn provides. Do not fork one without a reason noted in the feature file.
- Style with Tailwind and the CSS variable tokens (`--background`, `--foreground`, `--primary`, `--brand`, `--brand-deep`, `--brand-accent`). No hard-coded colors or hex values, no `dark:` color overrides that bypass tokens.
- Icons from `lucide-react` only. No emoji in the UI. Fonts: bundled Inter Variable only, no remote fonts.
- Keep components small and in the right folder: `components/ui/` for shadcn, `pages/<page>/` for page parts, `lib/` for helpers.

## States and quality
- Every screen works in light and dark, and has loading, empty and error states. Errors say what happened and what to do next in plain words.
- Respect `prefers-reduced-motion`. Motion is short (150 ms) and subtle.
- UI text is sentence case, short and plain. All user-visible strings sit in one place per page so Bangla UI text can be added later.

## Accessibility
- Every control has an accessible name, is reachable by keyboard and shows a visible focus ring.
- Status text (overlay, toasts, recording state) uses an ARIA live region.
- Contrast meets WCAG AA in both themes. Nothing is conveyed by color alone.

## Data and security
- Renderer code never imports Node or Electron APIs. It calls the typed preload API only, and never receives secrets or file paths it does not need.
- Server-style data comes from typed IPC calls, local UI state from Zustand. Render untrusted text (transcripts, clipboard, model output) as text, never as HTML.
