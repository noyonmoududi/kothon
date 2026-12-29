---
id: P06-F06
title: Quick web search
phase: "06"
status: todo
depends: [P06-F04]
---

# P06-F06: Quick web search

**Goal:** Search the web by voice in the default browser.

## Tasks
- Tool `web_search` that opens the default browser with a search URL (risk `write`, URL shown in the preview).
- Only `https` URLs. The query is URL-encoded.
- No page content is fetched by the app.

## Acceptance criteria
- [ ] The browser opens with the right query.
- [ ] Non-https targets are rejected.

## Tests
- URL builder tests including Bangla text and special characters.
