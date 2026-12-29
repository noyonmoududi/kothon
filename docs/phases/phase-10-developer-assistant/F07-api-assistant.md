---
id: P10-F07
title: API assistant
phase: "10"
status: todo
depends: [P10-F01, P06-F02]
evals: [EV-07]
---

# P10-F07: API assistant

**Goal:** Help design and test HTTP requests.

## Tasks
- Explain an API response, build a request from a description, and produce a `curl` or `fetch` snippet.
- Tool `http_request` is `destructive` with allowed hosts. Secrets are never shown to the model.
- Response size limit.

## Acceptance criteria
- [ ] A request is only sent after approval.
- [ ] Blocked hosts are refused.

## Tests
- Request builder and host allow-list tests.

## AI evals
Add cases and suite for EV-07, run `/ai-eval`. Not done until every hard gate passes.
