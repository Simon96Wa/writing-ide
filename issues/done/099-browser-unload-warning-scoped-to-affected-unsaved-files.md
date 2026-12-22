# Scope unsaved-changes warnings to the affected files

## Problem

When the user reloads the browser tab, closes it, or opens a new folder while there are unsaved editor changes, the existing unsaved-changes warning appears or should appear.

In these workspace-leaving scenarios, the warning currently refers implicitly to all open editors with unsaved changes. That makes the message too broad and unclear, especially compared to the per-tab close warning that already exists for closing a single editor tab.

## Solution

Refine the warning flow for browser unload and workspace-switch actions so it communicates exactly which unsaved file or files are affected by the reload, close, or open-folder action, instead of feeling like a generic warning for every dirty editor.

## Acceptance criteria

- [x] Reloading the browser tab with unsaved changes still triggers an unsaved-changes warning
- [x] Closing the browser tab/window with unsaved changes still triggers an unsaved-changes warning
- [x] Opening a new folder while unsaved changes exist triggers an unsaved-changes warning before the workspace switch proceeds
- [x] The warning is scoped clearly to the file or files that would actually lose unsaved changes where the platform allows custom copy
- [x] The messaging distinguishes browser-level/workspace-level warnings from the existing single-tab close confirmation
- [x] If multiple dirty tabs are affected, the wording makes that explicit instead of implying a single active editor only

## Technical approach

1. Review the current unload-warning trigger path and the open-folder flow to identify how dirty tabs are aggregated before navigation or workspace replacement.
2. Define UX copy for browser unload and open-folder actions separately from the existing editor-tab close dialog.
3. Pass explicit dirty-file context into the warning state so the message can reflect one affected file vs multiple affected files.
4. Ensure the open-folder action pauses until the user confirms whether to continue despite unsaved changes.
5. Add tests for reload, browser close, and open-folder scenarios with one dirty tab and multiple dirty tabs.

## Dependencies

- Issue #013 (unsaved changes warning)

## What was done

- Added a browser `beforeunload` guard that triggers the native unsaved-changes prompt whenever at least one dirty editor tab exists.
- Added a dedicated workspace-switch confirmation flow before `Open folder` / `Reselect folder` proceeds while dirty tabs are present.
- The workspace-switch dialog now lists the affected file names and adapts its copy for one file vs multiple files.
- Added `Save and continue`, `Discard and continue`, and `Cancel` actions for the folder-switch flow.
- Preserved the existing single-tab close confirmation as a separate interaction pattern.
- Added app tests for browser unload prompting, multi-file folder-switch warning copy, and save/discard continuation paths.

## Key decisions

1. Kept browser reload/close on the native `beforeunload` prompt because modern browsers do not allow reliable custom per-file text there.
2. Scoped the explicit file list to the folder-switch dialog, where we fully control the UX copy and action buttons.
3. Reused the existing dirty-tab state as the source of truth instead of introducing a second unsaved-changes model.
4. Kept the issue focused on guarding risky transitions and did not expand it into auto-save or dirty-state persistence across reloads.

## Files changed

- `app/src/App.tsx`
- `app/src/styles/app.css`
- `app/src/__tests__/App.test.tsx`

## Verification

- `npm.cmd run test -- App.test.tsx`
- `npm.cmd run typecheck`

## Blockers or notes for next iteration

- Browser-level reload/close warnings remain generic because the platform only exposes the native confirmation prompt in `beforeunload`.
