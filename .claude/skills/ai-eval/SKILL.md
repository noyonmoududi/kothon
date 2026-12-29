---
name: ai-eval
description: Run Kothon AI evaluation suites (usage /ai-eval EV-03, /ai-eval phase 05, or /ai-eval all) and record the results in docs/ai-eval.md.
argument-hint: "<suite ID | phase NN | all>"
---

Run evals: $ARGUMENTS

1. Read `docs/ai-eval.md` for the suite definitions, gates and recording rules, and `.claude/rules/ai.md`.
2. Run `npm run eval -- --suite <ID>`, `--phase <NN>` or `--all`. Keys come from `.env` through the app's dev loader. Never print or read the keys yourself. If the keys are missing, say which ones and stop.
3. For each suite report: score, every failed case id with the reason, and which hard gates failed.
4. Append one row per suite to the Results log (section 6) with date, provider and model, prompt version, score, gate result and notes. On the first run of a suite also fill the Baselines table (section 7) and replace the "initial" target with baseline plus margin.
5. A failed hard gate means the feature is not done. Do not weaken the dataset or the check. Fix the prompt or code, bump the prompt version, and run again. If the failure is a product bug that cannot be fixed now, log it in `docs/BUGS.md` as S1 (hard gate) or S3 (soft target).
6. Do not tick any acceptance box because of an eval. The `/task` skill does that after tests and evals both pass.
