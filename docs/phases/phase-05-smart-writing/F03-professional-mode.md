---
id: P05-F03
title: Professional mode
phase: "05"
status: in-progress
depends: [P05-F01]
evals: [EV-03]
---

# P05-F03: Professional mode

**Goal:** Turn casual speech into a professional message or email.

## Tasks
- Prompt with tone controls (formal, friendly-professional). Keep facts and numbers exact.
- Never add commitments, dates or names that were not spoken.
- Dataset cases and the suite.

## Acceptance criteria
- [ ] EV-03 hard gates pass.
- [ ] No invented commitments in the eval set.

## Tests
- Prompt builder unit tests.

## AI evals
Add cases and suite for EV-03, run `/ai-eval`. Not done until every hard gate passes.

## Notes
- Tone is a setting (`professionalTone`: friendly, the default, or formal), shown in Dictation settings.
- Prompt version 5. EV-03 now holds 60 Smart English and 34 Professional cases.
- Still open: a full EV-03 run of professional 5 (the Gemini key hit HTTP 429 on 2027-01-01). Both boxes stay unticked until it passes.
- No packages added.
