# Restore Project Feedback Workflow and Dialog Coverage

## Type

AFK

## What to build

Restore Project Feedback behavior at its intended seams: the server-scoped workflow owns loading and mutations, the dialog owns visible state and interaction behavior, and App retains composition tracers only.

## Acceptance criteria

- [x] Workflow tests cover successful and failed load, create, vote, edit, and delete transitions without mounting the complete application.
- [x] Dialog tests cover empty and populated states, validation, pending and error feedback, owner-only controls, create/edit/delete/vote interactions, and accessible labels.
- [x] Application tests retain only representative opening, closing, availability, and wiring paths.
- [x] Every retained product behavior has a named workflow or dialog contract rather than a broad App-level feedback test.
- [x] The feedback board remains server-scoped for real and sample workspaces under ADR 0008.

## Review notes

- `project-feedback-workflow.test.ts` now proves ready and load-error states; successful create, vote, edit, and delete merges; and rejected create, vote, edit, and delete behavior. The optimistic vote rollback remains explicitly covered.
- `ProjectFeedbackDialog.test.tsx` now proves the empty board, whitespace validation, create and vote pending/error state, author-only edit/delete controls, all mutation callbacks, and semantic accessible labels.
- `App.test.tsx` remains a deliberately mocked composition tracer: it tests availability-gated launch, initial load wiring, and close behavior, without reproducing the board's interaction matrix.
- The workflow checks central availability before requests and only consumes `ProjectFeedbackStore`; dialog and App tests preserve visible offline unavailability. No workspace or browser-cache feedback persistence is introduced.

## Files changed

- `app/src/feedback/project-feedback-workflow.test.ts`
- `app/src/components/ProjectFeedbackDialog.test.tsx`
- `issues/260-restore-project-feedback-workflow-and-dialog-coverage.md`
- `issues/review/260-restore-project-feedback-workflow-and-dialog-coverage.md`

## Verification

- `npm.cmd test -- --run src/feedback/project-feedback-workflow.test.ts src/components/ProjectFeedbackDialog.test.tsx src/__tests__/App.test.tsx`
- `npm.cmd run typecheck`
- `npm.cmd run lint`
- `npm.cmd run test` — blocked by four `ExplorerPanel` drag-and-drop failures in pre-existing, unrelated working-tree changes; all 21 focused feedback tests pass.
