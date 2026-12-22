## Parent

- [ADR 0008: Project feedback is server-scoped with browser convenience identity](../../docs/adr/0008-project-feedback-is-server-scoped-with-browser-convenience-identity.md)

## What to build

Allow users to edit and permanently delete only the project feedback entries they created, using the stored browser identity as the ownership boundary.

This slice should complete the ownership flow end to end: authored entries expose edit and delete controls only to their creator, edits persist back into the shared project file, and deletion removes the entry permanently from the board.

## Acceptance criteria

- [x] Feedback entries created by the current browser show edit and delete actions.
- [x] Feedback entries created by a different browser identity do not expose edit or delete actions.
- [x] Editing an owned entry allows changing only `description`.
- [x] Saving an edit persists the updated content into the shared project feedback file and updates the board immediately.
- [x] Deleting an owned entry removes it permanently from the board and from the shared project feedback file.
- [x] Reloading the app after editing or deleting preserves the edited or deleted state.
- [x] Failed edit or delete operations surface a clear error and do not leave the board in a partially updated state.
- [x] Ownership checks are derived from the current browser identity and cannot accidentally grant edit/delete controls to non-owners.

## Blocked by

- [x] [issues/101-create-project-feedback-entries.md](101-create-project-feedback-entries.md)

## Done notes

- Added owner-only feedback mutation helpers for edit/delete and reused the stored browser identity as the ownership guard in both UI and persistence flows.
- Implemented inline editing for feedback descriptions plus permanent delete controls inside the feedback board without changing the project feedback file format.
- Kept failed edit/delete saves from mutating persisted board state and surfaced the existing workspace-root save error message on the affected card.
- Extended the feedback board close-draft guard so unsaved inline edits are treated like unsaved new-feedback drafts.

## Key decisions

- Ownership is enforced twice: action buttons only render for the current author browser id, and the underlying mutation helpers/App handlers also no-op or reject non-owner mutations.
- Editing only updates `description` and `updatedAt`; `id`, `createdAt`, `authorBrowserId`, and `voterBrowserIds` remain unchanged.
- Edit/delete saves are applied after a successful write rather than leaving optimistic state behind, which keeps failure recovery simple and prevents partially updated board state.

## Files changed

- `app/src/App.tsx`
- `app/src/components/ProjectFeedbackDialog.tsx`
- `app/src/feedback/project-feedback.ts`
- `app/src/feedback/project-feedback.test.ts`
- `app/src/__tests__/App.test.tsx`
- `app/src/styles/panel.css`

## Verification

- `npm run test`
- `npm run typecheck`

## Notes for next iteration

- Feedback entries still only show creation time. If the board should expose edit history or “edited” badges later, that can build on the now-updated `updatedAt` field.
