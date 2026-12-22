## Parent

[ADR 0003: Safe anchored rewrite suggestions](../../docs/adr/0003-safe-anchored-rewrite-suggestions.md)

## What to build

Implement anchored matching and apply suggestions into the editor as tracked changes by locating the unique occurrence of textBefore + textToReplace + textAfter.

## Acceptance criteria

- [x] A matcher finds the unique anchored occurrence and returns a from/to range.
- [x] Suggestions with zero or multiple matches are dropped and reported via a short chat warning.
- [x] Applying a suggestion inserts tracked changes (insert/delete) instead of raw text replacement.
- [x] Basic tests cover unique, missing, and ambiguous matches.

## Blocked by

[issues/done/002-anchored-output-contract.md](002-anchored-output-contract.md)

## Updates

- Decisions: anchored matching runs on editor plain text; unmatched/ambiguous suggestions are removed and reported via a chat warning.
- Files changed: app/src/suggestions/matcher.ts, app/src/suggestions/apply.ts, app/src/suggestions/store.ts, app/src/components/EditorPanel.tsx, app/src/components/ChatPanel.tsx, app/src/App.tsx, app/src/styles/editor.css, app/src/__tests__/suggestions.test.ts, app/src/__tests__/ChatPanel.test.tsx.
- Tests: `npm run test`, `npm run typecheck` (app).

