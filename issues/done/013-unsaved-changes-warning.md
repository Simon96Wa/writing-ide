# Warn user when closing a file with unsaved changes

## Problem

Currently, if a user has unsaved changes in a tab and tries to close it (clicking the X button), the changes are lost without warning.

## Solution

Implemented a close-confirmation flow for dirty tabs so the user can save and close, discard changes, or cancel.

## Acceptance criteria

- [x] Closing a tab with unsaved changes shows a confirmation dialog
- [x] User can choose to save and close, discard changes, or cancel
- [x] Warning indicator is visible before attempting to close

## What was done

- Added app-level dirty-tab close state in `App` so close requests are intercepted before removing a tab.
- Added a close-confirmation dialog in `EditorPanel` with `Save and close`, `Discard changes`, and `Cancel` actions.
- Added app-level tests for dirty-tab close behavior covering save-and-close, discard, and cancel flows.
- Added an editor panel test that asserts the `.tab-dirty` indicator is rendered for dirty tabs.
- Updated the app test harness to use a focused `EditorPanel` mock so `App` close behavior is tested without depending on TipTap internals.
- Hardened shared test setup with a `Text.prototype.getClientRects` shim to better support editor-related DOM interactions in jsdom.

## Key decisions

1. Tested the close workflow at the `App` layer because save/close state transitions live there.
2. Mocked `EditorPanel` inside `App.test.tsx` to keep the tests deterministic and avoid flaky editor-DOM coupling.
3. Used a lightweight custom dialog in the editor panel so the flow can support save, discard, and cancel instead of a two-option browser confirm.
4. Kept the visual dirty marker implementation simple and covered it with a focused panel test instead of reworking the indicator UI.

## Files changed

- `app/src/App.tsx`
- `app/src/components/EditorPanel.tsx`
- `app/src/styles/editor.css`
- `app/src/__tests__/App.test.tsx`
- `app/src/__tests__/EditorPanel.test.tsx`
- `app/src/setupTests.ts`

## Blockers or notes for next iteration

- No blockers.
- Full app test suite and app typecheck pass after these updates.
