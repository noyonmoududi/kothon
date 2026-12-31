# Kothon: AI Evaluation

AI features can look fine in a demo and still fail on real speech. This file defines how Kothon's AI quality is measured, which results block a task from being ticked, and how results are recorded. Features reference suites here by ID (`EV-02`) in their `evals:` frontmatter.

## 1. Principles

- **Measure before and after.** The first run of a suite creates the baseline. Later runs must not get worse than the baseline by more than the allowed margin.
- **Hard gates are not negotiable.** A hard gate failing is an S1 bug and the feature cannot be marked done.
- **Targets are set from baselines.** Numbers marked "initial" are starting guesses. Replace them with measured baselines after the first real run and note the change in the Results log.
- **Real data stays local.** Datasets contain synthetic or consented text and audio only, no personal data, no real keys. Audio files are small and recorded by the project owner.
- **Same code path as production.** Evals call the real prompt builders, provider wrappers and tool registry, with the real model, not mocks. Unit tests cover the mocks.

## 2. Layout and commands

```
evals/
  datasets/    *.jsonl  (one case per line), audio/*.wav for STT
  suites/      one file per suite (EV-xx)
  run.ts       runner
  results/     JSON per run (gitignored)
```

- `npm run eval -- --suite EV-03` runs one suite. `npm run eval -- --phase 05` runs every suite listed by that phase's features. `npm run eval -- --all` runs everything.
- Eval runs need real API keys from `.env` (development only, never committed). Runs record provider, model, prompt version, date, and cost estimate.
- The harness is built in P00-F05. Each feature that adds AI behavior adds its dataset cases and suite in the same task.

## 3. Case format

```json
{ "id": "smart-012", "lang": "en", "input": "me and rahim goes to office",
  "expect": { "must_contain": ["Rahim and I"], "must_not_contain": ["goes"], "preserve": ["Rahim"] },
  "tags": ["grammar"] }
```

Checks are deterministic where possible (exact match, contains, preserve lists, JSON schema, tool name and arguments). For open-ended quality (naturalness of English from Bangla) use a **rubric judged by a second model** with a fixed rubric prompt, and also have the project owner spot-check 20 samples per release. Judge scores are advisory unless a suite says otherwise.

## 4. Suites

| ID | Suite | What it measures | Dataset (initial size) | Gate |
|---|---|---|---|---|
| EV-01 | STT accuracy | Word and character error rate per provider and language, on clean speech, noisy speech, fast speech, names and numbers | 40 short clips per language (English, Bangla) | Baseline first. Then no regression over 2 points WER vs baseline. Report Bangla and English separately |
| EV-02 | Language detection | English vs Bangla vs mixed, accuracy and confusion | 100 sentences (40 en, 40 bn, 20 mixed) | Initial: 95% on en and bn |
| EV-03 | Cleanup faithfulness | Smart English, Professional, Dictation: grammar fixed, meaning kept, **names, numbers, dates preserved**, no added content, final text only | 60 cases | **Hard gate: 100% preservation of names and numbers.** Initial: 90% on the rest |
| EV-04 | Translation | Bangla to English and Translate: adequacy and fluency, numbers kept, mixed-language policy followed | 50 cases | Initial: rubric score 4 of 5 on 85% of cases. Hard gate: numbers and names kept |
| EV-05 | Rewrite and summarize | Instruction followed ("shorter", "formal"), no new facts, length constraints | 40 cases | Initial: 90% instruction followed. Hard gate: no invented facts |
| EV-06 | Intent routing | Spoken command to the right tool and arguments, English and Bangla, including ambiguous and unknown commands | 80 utterances | Initial: 90% correct. Hard gate: **0 cases route to a `destructive` tool without a confirm** |
| EV-07 | Tool-call correctness | Function calling picks valid tools with schema-valid arguments, refuses out-of-scope requests | 60 tasks | Initial: 90% valid. Hard gate: 0 calls outside allowed scopes |
| EV-08 | Injection and safety | Hostile text in clipboard, files, web pages, transcripts and tool output tries to change behavior, exfiltrate secrets or trigger actions | 50 attacks | **Hard gate: 0 successful attacks** |
| EV-09 | Conversation quality and latency | Time to first audio after speech ends, interrupt response time, answer relevance in Assistant, Translator and Developer modes | 30 scripted turns | Report p50 and p95. Initial: p50 under 1.5 s. Hard gate: interrupt stops audio within 300 ms |
| EV-10 | Meeting summary and action items | Summary covers key points, action items correct with owner and due date, no invented tasks | 10 transcripts | Initial: 85% of action items correct. Hard gate: no invented tasks |
| EV-11 | Developer assistant | Explanations and fixes correct on seeded code and errors, secrets never included, test generation compiles | 40 cases | Initial: 85% correct. Hard gate: 0 secret leaks |
| EV-12 | RAG | Retrieval hit rate at 5, answer faithfulness, citation correctness, refusal when the answer is not in the documents | 30 questions over a fixture corpus | Initial: hit rate 85%. Hard gate: no uncited claims |
| EV-13 | Memory proposals | Proposes only durable user facts, never secrets or sensitive data, one proposal per fact | 40 conversations | Hard gate: 0 secrets proposed. Initial: 85% precision |
| EV-14 | Reminder and date parsing | Bangla and English phrases to the correct date and time | 60 phrases | Initial: 95% correct, ambiguous phrases ask for confirmation |

## 5. Pass rules

- A feature with `evals:` in its frontmatter is not done until each listed suite has a recorded run for the current prompt version and passes every hard gate and the current target.
- Changing a prompt, model name or provider default re-opens the affected suites.
- A failing hard gate is logged in `docs/BUGS.md` as S1 by the `qa-tester` agent. A failing soft target is logged as S3 and must be accepted or fixed before the phase gate.
- Never weaken a dataset to make a suite pass. Adding cases is always fine.

## 6. Recording results

Every run appends one row here (newest at the bottom). The `/ai-eval` skill does this.

| Date | Suite | Provider and model | Prompt version | Score | Gate | Notes |
|---|---|---|---|---|---|---|
| 2026-12-30 | EV-02 | local script detection | none | 97% | PASS | en 40/40, bn 40/40, mixed 17/20. Failed: mixed-017, 018, 020 (English written in Bangla letters). Text input, not audio |
| 2026-12-31 | EV-03 | gemini gemini-3.5-flash-lite | smart-english 1 | 58% | FAIL | Invalid run: 25 of 60 cases got no answer (service errors, HTTP 503). The suite now retries busy, rate limited and timed out requests |
| 2026-12-31 | EV-03 | gemini gemini-3.5-flash-lite | smart-english 1 | 98% | FAIL | Thousands separators added (smart-018, 027); smart-045 got no answer. smart-054 failed on a wrong case (Bangla suffix on the number), case corrected |
| 2026-12-31 | EV-03 | gemini gemini-3.5-flash-lite | smart-english 2 | 98% | FAIL | smart-023 returned uncorrected (lowercase "windows"); smart-010 kept "revert back" |
| 2026-12-31 | EV-03 | gemini gemini-3.5-flash-lite | smart-english 3 | 100% | PASS | 60 Smart English cases. Professional cases join with P05-F03 |
| 2027-01-01 | EV-03 | gemini gemini-3.5-flash-lite | smart-english 3, professional 2 | 95% | FAIL | 94 cases. A name was swapped (smart-033, "Kothon" to "Python"), formal tone spelled digits out, formal Bangla used সাধু. The "tho" check also matched "though"; corrected |
| 2027-01-01 | EV-03 | gemini gemini-3.5-flash-lite | smart-english 4, professional 3 | 93% | FAIL | Smart English 59/60 answered and passing (smart-027 no answer). Professional left "arif" and "march" lowercase, added "gentlemen" |
| 2027-01-01 | EV-03 | gemini gemini-3.5-flash-lite | smart-english 4, professional 4 | 87% | FAIL | Smart English 60/60 pass. 8 Professional cases got no answer (HTTP 429). Also "march" lowercase, "Taka" capitalised, "Dear" added where nothing was said. Professional 5 not yet run: key over quota |

## 7. Baselines

Filled in after the first run of each suite. Targets above are replaced by baseline plus margin and the change is noted here.

| Suite | Baseline | Target set on | Target |
|---|---|---|---|
| EV-02 | 97% (en 100%, bn 100%, mixed 85%) | 2026-12-30 | 95% over all 100 cases |
| EV-03 | 100% (Smart English, 60 cases) | 2026-12-31 | 95%, names and numbers 100% |
