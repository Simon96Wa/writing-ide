# Serialize Project Feedback Mutations

## Parent

- #243 - Project Complexity and Test Suite Refactoring.

## Type

AFK

## What to build

Make Project Feedback mutations lossless when a writer starts multiple actions before earlier saves settle. Preserve the server-scoped feedback board and optimistic interaction model while ensuring that a later success cannot be overwritten by an earlier stale save or rollback.

## Acceptance criteria

- [x] Create, vote, edit, and delete operations cannot silently overwrite another locally initiated feedback mutation.
- [x] A failed optimistic operation cannot restore a stale snapshot over a later successful operation.
- [x] The workflow exposes pending and failure state that remains understandable to the dialog during queued or rejected work.
- [x] Race tests prove the chosen ordering and rollback contract using the existing ProjectFeedbackStore seam.
- [x] The change preserves the server-scoped board, browser-local convenience identity, and existing writer-visible feedback behavior.
- [x] Obsolete mutation helpers, fixtures, or tests are removed in the same change.

## Offline behavior

- [x] The workflow checks the central connectivity capability before beginning a server mutation.
- [x] Offline and server-unavailable actions make no silent request and retain visible unavailable or error state.
- [x] No queued mutation is persisted to workspace storage or browser cache without an explicit product decision.

## Existing capabilities

- Inspected libraries and project abstractions: ADR 0008 keeps feedback server-scoped; ProjectFeedbackStore performs the existing read/write path; the workflow owns optimistic transitions.
- Reusable APIs, components, or utilities: `project-feedback-workflow`, ProjectFeedbackStore, feedback domain operations, and the coverage restored by #260.
- Custom coordination is necessary because the current full-board replacement save path has no local ordering or revision contract for overlapping mutations.

## Recommended LLM reasoning

- Model: gpt-5.6-terra
- Reasoning effort: high

## Blocked by

- #260 - Restore Project Feedback Workflow and Dialog Coverage.

## Labels

- needs-triage
- feedback
- reliability
- concurrency
- testing

## Implementation notes (2026-09-13)

- Replaced independent feedback saves with one optimistic local mutation queue. Each queued operation reads the newest server board only after its predecessor settles, then writes its own transformed result.
- The workflow now derives the visible board from the last confirmed server file plus pending mutations. A rejection removes only its own mutation, so a later optimistic or saved mutation remains intact.
- Added `pendingMutationCount` and `mutationErrorMessage` to the workflow state and surfaced them in the feedback dialog without hiding the board.
- Preserved server-scoped storage and browser-local identity. Queued work is memory-only; both enqueueing and execution check the central connectivity capability.

## Files changed

- `app/src/feedback/project-feedback-workflow.ts`
- `app/src/feedback/project-feedback-workflow.test.ts`
- `app/src/components/ProjectFeedbackDialog.tsx`
- `app/src/components/ProjectFeedbackDialog.test.tsx`
- `app/src/App.tsx`

## Verification and review

- Passed: focused feedback workflow and dialog suites (2 files, 18 tests).
- Passed: full application test suite.
- Passed: `npm.cmd run typecheck`.
- Lint passed with 0 errors; the repository retains 76 pre-existing warnings.
- `git diff --check` passed.
- Review against Issue 261 found no Critical, High, Medium, or Low findings; see `issues/review/261-serialize-project-feedback-mutations.md`.
