## Parent

- [ADR 0008: Project feedback is server-scoped with browser convenience identity](../../docs/adr/0008-project-feedback-is-server-scoped-with-browser-convenience-identity.md)

## What to build

Extend the feedback board so users can create new project feedback entries with a description, and persist them into the shared feedback file in the project root.

This slice should deliver the first write path end to end: the form is visible in the feedback surface, submission creates a durable project entry, and the new item appears immediately in the existing board list.

## Acceptance criteria

- [x] The feedback surface includes a create form with exactly one user-editable field: `description`.
- [x] Submitting a valid form creates a new feedback entry in the project feedback file in the app root.
- [x] A newly created entry appears immediately in the board without requiring a full app reload.
- [x] Newly created entries include durable metadata needed by later slices, including entry identity, timestamps, and author browser identity.
- [x] Reloading the app after creating an entry restores that entry from the project feedback file.
- [x] Validation prevents creating empty or whitespace-only entries and communicates the problem clearly to the user.
- [x] A failed save shows a clear error and does not leave the board in a partially updated state.

## Blocked by

- [issues/100-feedback-entry-point-and-empty-board.md](100-feedback-entry-point-and-empty-board.md)

## What was done

- Added a create form to the feedback dialog with exactly one editable field: `description`.
- Added a feedback-entry factory in the feedback domain so ids, timestamps, author browser identity, and initial vote state are created consistently in one place.
- Wired the app to save new entries into `.ai-writing-ide-feedback.json`, refresh the in-memory board immediately after a successful write, and preserve the new row across reloads.
- Added validation and failure handling so whitespace-only submissions are blocked and failed writes surface a clear message without partially updating the board.
- Added tests for feedback entry creation metadata, persistence ordering, and the end-to-end create flow in the app UI.

## Key decisions

1. Kept entry creation metadata in the feedback domain rather than the dialog so later edit, vote, and delete slices can reuse the same invariants.
2. Trimmed `description` before persistence to keep saved project feedback clean while still validating based on the exact user input.
3. Only updated the visible board after `writeProjectFile` succeeded, which avoids optimistic UI drift when the project-root save fails.
4. Switched the deterministic sort tie-breaker to descending `createdAt`, matching the concept note that newer equally voted ideas should stay more visible.

## Files changed

- `app/src/App.tsx`
- `app/src/components/ProjectFeedbackDialog.tsx`
- `app/src/feedback/project-feedback.ts`
- `app/src/feedback/project-feedback.test.ts`
- `app/src/styles/panel.css`
- `app/src/__tests__/App.test.tsx`

## Verification

- `npm.cmd run test`
- `npm.cmd run typecheck`

## Blockers or notes for next iteration

- The board still refreshes only on local actions and on dialog open; it does not watch for external edits to the project feedback file.
- Voting, editing, and deletion can build on the new domain entry factory and save path without needing another workspace-access seam.
