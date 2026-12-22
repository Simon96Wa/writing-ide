## Parent

[ADR 0003: Safe anchored rewrite suggestions](../../docs/adr/0003-safe-anchored-rewrite-suggestions.md)

## What to build

Update the rewrite output contract so the LLM emits anchored suggestions (textBefore/textAfter), then parse and store them client-side while keeping the reasoning text visible in chat and a short status line for the count.

## Acceptance criteria

- [x] Server rewrite prompt instructs the anchored suggestion format with required fields.
- [x] Client parses `<suggestions>` blocks into anchored suggestion objects and rejects invalid entries.
- [x] Chat shows a short "X Vorschlaege generiert" status while keeping reasoning text visible.
- [x] Existing output parsing tests are updated to cover anchored fields.

## Blocked by

None - can start immediately

## Updates

- Decisions: anchored contract uses required fields `textBefore`, `textToReplace`, `textAfter`, `textReplacement`, `reason`; invalid entries are filtered only when fields are missing or non-string.
- Files changed: app/src/suggestions/types.ts, app/src/suggestions/parser.ts, app/src/__tests__/suggestions.test.ts, app/src/__tests__/ChatPanel.test.tsx, server/app/main.py.
- Tests: `npm run test` (from app) passes; `npm run typecheck` (from app) passes.

