## Parent

- [ADR 0008: Project feedback is server-scoped with browser convenience identity](../../docs/adr/0008-project-feedback-is-server-scoped-with-browser-convenience-identity.md)

## What to build

Add browser-id-based upvoting to project feedback entries and sort the board by popularity so the most supported ideas rise to the top.

This slice should deliver the complete voting path end to end: the app recognizes the current browser identity, users can toggle their upvote on existing entries, the vote count updates locally, and the board reorders itself by descending popularity.

## Acceptance criteria

- [x] Each feedback entry shows its current upvote count.
- [x] Each feedback entry shows whether the current browser has already upvoted it.
- [x] Clicking the upvote control adds the current browser's vote if it has not voted yet.
- [x] Clicking the upvote control again removes the current browser's vote if it has already voted.
- [x] A browser identity can contribute at most one upvote per feedback entry.
- [x] Vote changes are persisted into the shared project feedback file and survive reload.
- [x] The feedback board sorts entries by descending upvote count.
- [x] Ties between equally voted entries resolve deterministically so the order does not feel random.
- [x] Upvote interaction updates the local UI immediately without requiring a full app reload.
- [x] The UI exposes only the total upvote count and the current user's clicked state, not the identities of other voters.

## Blocked by

- [issues/101-create-project-feedback-entries.md](101-create-project-feedback-entries.md)

## What was done

- Added a feedback-domain upvote toggle helper that enforces one vote per browser identity, preserves content timestamps, and re-sorts entries after each vote change.
- Normalized persisted voter id arrays so duplicate browser ids cannot inflate popularity counts when loading or saving the shared feedback file.
- Wired the app to optimistically update the local feedback board when a vote is toggled, persist the change into `.ai-writing-ide-feedback.json`, and roll back the board if the save fails.
- Split each feedback card into separate details and vote controls so the current browser's vote state is visible and keyboard-accessible without nesting interactive elements.
- Added focused tests for vote toggling, tie-break sorting, persistence normalization, reload survival, and local board reordering.

## Key decisions

1. Kept `updatedAt` unchanged when votes toggle, matching the concept note that popularity changes should not masquerade as content edits.
2. Used descending vote count, then descending `createdAt`, then ascending `id` as the explicit deterministic ordering rule.
3. Applied optimistic UI updates for voting, but only within local app state; failed saves roll back to the previous board and surface an error in the dialog.
4. Separated the expand/collapse control from the upvote toggle to keep the markup accessible and avoid accidental card expansion while voting.

## Files changed

- `app/src/App.tsx`
- `app/src/components/ProjectFeedbackDialog.tsx`
- `app/src/feedback/project-feedback.ts`
- `app/src/feedback/project-feedback.test.ts`
- `app/src/styles/panel.css`
- `app/src/__tests__/App.test.tsx`

## Verification

- `npm.cmd test`
- `npm.cmd run typecheck`

## Blockers or notes for next iteration

- The feedback board still refreshes from disk on dialog open and local actions only; it does not live-sync if another editor instance changes the shared feedback file while the dialog is already open.
- The vote domain helper and current-browser state are now reusable for the upcoming owner edit and delete slice.
