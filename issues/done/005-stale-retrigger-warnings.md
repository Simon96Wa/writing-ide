## Parent

[ADR 0003: Safe anchored rewrite suggestions](../../docs/adr/0003-safe-anchored-rewrite-suggestions.md)

## What to build

Handle stale and retrigger flows: clear existing suggestions on new rewrite triggers and warn when suggestions can no longer be applied.

## Acceptance criteria

- [x] New rewrite triggers clear all existing suggestions before inserting new ones.
- [x] When a suggestion can no longer be matched, it is discarded and a short warning is shown in chat.
- [x] Stale suggestions are visually differentiated from fresh ones.
- [x] Tests cover retrigger clearing and stale warning behavior.

## Blocked by

[issues/done/003-anchored-matcher-apply-suggestions.md](003-anchored-matcher-apply-suggestions.md)

## Done

- Decisions:
  - Rewrite-triggered suggestion batches now replace the previous open batch instead of appending.
  - Suggestion batches are tracked by assistant message id so older batches can be marked stale in chat.
  - Stale drops use an explicit discard path so unmatched suggestions clear the active batch, emit the warning, and preserve stale batch state for UI display.
- Files changed:
  - `app/src/App.tsx`
  - `app/src/components/ChatPanel.tsx`
  - `app/src/components/EditorPanel.tsx`
  - `app/src/styles/chat.css`
  - `app/src/suggestions/apply.ts`
  - `app/src/suggestions/store.ts`
  - `app/src/suggestions/types.ts`
  - `app/src/__tests__/ChatPanel.test.tsx`
  - `app/src/__tests__/EditorPanel.test.tsx`
  - `app/src/__tests__/suggestions.test.ts`
- Tests:
  - `npm.cmd run test -- src/__tests__/suggestions.test.ts`
  - `npm.cmd run test -- src/__tests__/ChatPanel.test.tsx`
  - `npm.cmd run test -- src/__tests__/EditorPanel.test.tsx`
  - `npm.cmd run test` (fails in existing `src/__tests__/App.test.tsx` because the Python test server cannot be spawned in this environment)
  - `npm.cmd run typecheck`
- Blockers or notes:
  - Full app test suite is still partially blocked by the existing Python-based chat server spawn in `App.test.tsx`.

