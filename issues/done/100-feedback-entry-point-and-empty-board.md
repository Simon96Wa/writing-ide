## Parent

- [ADR 0008: Project feedback is server-scoped with browser convenience identity](../../docs/adr/0008-project-feedback-is-server-scoped-with-browser-convenience-identity.md)

## What to build

Add a new feedback entry point to the left menu above the existing settings action and connect it to a project-scoped feedback board surface.

This first vertical slice should deliver the complete read path end to end: users can open the feedback board, the app attempts to load the shared feedback file from the project root, and the UI shows a clear empty state when no feedback exists yet.

## Acceptance criteria

- [x] The left menu shows a new feedback action directly above the existing settings action.
- [x] Activating the feedback action opens a dedicated feedback surface without breaking the current editor, explorer, or chat flows.
- [x] The app reads the project feedback file from the active workspace root through an owned workspace-access seam instead of treating it like a normal editor tab.
- [x] If the feedback file does not exist yet, the feedback surface shows a clear empty-board state instead of an error.
- [x] If the feedback file exists and contains valid entries, the feedback surface renders them in read-only form.
- [x] Existing feedback entries can be individually expanded and collapsed.
- [x] If the feedback file cannot be read or parsed, the user sees a clear error state and the rest of the app remains usable.
- [x] Reloading the app with the same workspace still allows reopening the feedback board and reading the same project-scoped data.

## Blocked by

None - can start immediately

## What was done

- Added a new `Feedback` action above `Settings` in the left menu and wired it into `App`.
- Added a dedicated feedback dialog with workspace-empty, loading, error, and no-feedback states.
- Rendered existing project feedback entries in read-only form with per-entry expand/collapse behavior.
- Extended the workspace file-access seam with explicit project-root file read/write methods so feedback metadata can be loaded outside the editor-tab model.
- Added tests for project-root file access, feedback-file normalization, and the app-level feedback board flow.

## Key decisions

1. Kept the first slice read-only on purpose so the feature now has a complete, demoable entry and load path before adding write behavior.
2. Reused the existing modal/dialog visual language from assistant settings so the new surface feels native to the current UI.
3. Added both `readProjectFile` and `writeProjectFile` to the workspace seam now, even though this slice only needs reads, because the existing feedback domain already expects the paired contract and later slices build directly on it.
4. Treated a missing feedback file as an empty board rather than as an error, while still surfacing parse or read failures as a dedicated message.

## Files changed

- `app/src/App.tsx`
- `app/src/components/MenuBar.tsx`
- `app/src/components/ProjectFeedbackDialog.tsx`
- `app/src/styles/menu-bar.css`
- `app/src/styles/panel.css`
- `app/src/utils/file-access.ts`
- `app/src/utils/browser-file-access.ts`
- `app/src/feedback/project-feedback.test.ts`
- `app/src/__tests__/browser-file-access.test.ts`
- `app/src/__tests__/App.test.tsx`
- `app/src/__tests__/App.chat-persistence.test.tsx`

## Verification

- `npm.cmd run test -- src/__tests__/browser-file-access.test.ts src/feedback/project-feedback.test.ts src/__tests__/App.test.tsx src/__tests__/App.chat-persistence.test.tsx`
- `npm.cmd run typecheck`

## Blockers or notes for next iteration

- The feedback board is intentionally read-only in this slice; creation belongs to `issues/101-create-project-feedback-entries.md`.
- The dialog currently loads feedback when opened and does not watch for external file changes; that remains aligned with the local-only design for now.
