## What to build

Extract transcript rendering policy from `ChatPanel` into a dedicated module that maps chat messages and suggestion state into display-ready rows, including visible message body, raw suggestion block, suggestion counts, and fresh/stale status labels.

This slice should leave the UI behavior unchanged while making transcript policy easier to test and extend.

## Priority

Medium

## Type

AFK

## Acceptance criteria

- [ ] `ChatPanel` consumes a dedicated transcript rendering module for message display state.
- [ ] Suggestion block hiding and raw-toggle display behavior remain unchanged.
- [ ] Fresh and stale suggestion labels are still rendered correctly.
- [ ] Invalid or missing suggestion blocks are handled cleanly.
- [ ] Transcript policy is covered by focused tests without requiring full panel rendering for every case.

## Blocked by

None - can start immediately

## Context

`ChatPanel` currently owns message rendering, suggestion parsing policy, raw-toggle persistence, and input UI at the same time. The rendering policy itself is mostly pure logic, which makes it a good candidate for a deeper module with a smaller interface.

## Notes

- Keep markdown rendering inside the UI layer.
- Move only the transcript projection and suggestion display policy into the new module.
