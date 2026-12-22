## Parent

[ADR 0003: Safe anchored rewrite suggestions](../../docs/adr/0003-safe-anchored-rewrite-suggestions.md)

## What to build

Add a hover UI that shows suggestion metadata (reason, author) and provides Accept/Reject actions, plus global Accept All/Reject All actions.

## Acceptance criteria

- [x] Hovering a suggestion shows the reason and author metadata.
- [x] Accept and Reject update the document and remove the suggestion.
- [x] Accept All and Reject All actions are available and update all open suggestions.
- [x] UI tests cover the hover menu content and actions.

## Blocked by

[issues/done/003-anchored-matcher-apply-suggestions.md](003-anchored-matcher-apply-suggestions.md)

## Updates

- Decisions: suggestion hover UI exposes `reason` and `author`, supports single accept/reject, and adds global accept-all/reject-all actions in the editor header.
- Files changed: app/src/components/EditorPanel.tsx, app/src/suggestions/apply.ts, app/src/suggestions/store.ts, app/src/suggestions/types.ts, app/src/styles/editor.css, app/src/__tests__/EditorPanel.test.tsx, app/src/__tests__/suggestions.test.ts.
- Tests: `npm.cmd run test -- src/__tests__/suggestions.test.ts src/__tests__/ChatPanel.test.tsx src/__tests__/EditorPanel.test.tsx`, `npm.cmd run typecheck` (app).

