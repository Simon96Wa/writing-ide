## What to build

Persist the last selected workspace root so the explorer can show it after reload and allow the user to reselect the same folder to reload the tree. Store metadata only (no auto-open without user action).

## Acceptance criteria

- [x] After a folder is selected, its name or path is saved locally.
- [x] On reload, the Explorer shows the last workspace label and offers a reselect action that reloads the tree snapshot.
- [x] If the stored root is missing or invalid, the UI falls back to the empty state without errors.

## Blocked by

- [issues/done/001-local-workspace-3-panel-layout.md](001-local-workspace-3-panel-layout.md)

## Done

- Added `WORKSPACE_ROOT_KEY` constant for localStorage key
- Added `saveWorkspaceRoot()` and `loadWorkspaceRoot()` functions
- Added `workspaceRoot` state to App component
- On folder pick, saves workspace name to localStorage
- Explorer header shows workspace name when a root is stored
- Explorer header button changes to "Reselect folder" when workspace is stored
- Empty state shows "Workspace: 'X'. Click 'Reselect folder' to reload the tree." when workspace root is stored but tree is null
- CSS styling for `.workspace-name` class added
- Two new tests added: one for workspace persistence, one for missing workspace fallback

