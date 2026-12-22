## What to build

Add a manual refresh action to the Explorer header that reloads the workspace tree on demand.

The refresh action should appear in the top header bar next to the folder reselect action. Because the current reselect icon already looks like a refresh action, replace it with a clearer "reselect/open folder" icon and use the refresh-style icon for the new reload action.

## Acceptance criteria

- [x] Explorer header shows a dedicated refresh icon button next to the reselect folder button.
- [x] Clicking refresh rebuilds and reloads the current workspace tree without requiring the user to reselect the folder.
- [x] The reselect folder action remains available, but uses an icon that no longer reads like "refresh".
- [x] If no workspace is open, the refresh action is hidden or disabled.

## UI Notes

- Place the refresh action in the Explorer header bar beside the reselect folder action.
- Use distinct affordances so the two actions are visually unambiguous:
  - Refresh = reload current tree
  - Reselect folder = choose a different workspace folder

## Blocked by

- [issues/done/001-local-workspace-3-panel-layout.md](done/001-local-workspace-3-panel-layout.md)

## Done

- Decisions:
  - The Explorer header now keeps two distinct actions on the right: `Refresh explorer` for rebuilding the current tree and `Open/Reselect folder` for choosing a workspace handle.
  - Refresh uses the existing workspace access abstraction via `buildTree()` so the current workspace stays open and only the tree data is reloaded.
  - The refresh action is disabled whenever no tree is currently loaded or a workspace action is already running.
- Files changed:
  - `app/src/App.tsx`
  - `app/src/components/ExplorerPanel.tsx`
  - `app/src/__tests__/App.test.tsx`
  - `app/src/__tests__/ExplorerPanel.test.tsx`
- Tests:
  - `npx.cmd vitest run src/__tests__/ExplorerPanel.test.tsx`
  - `npx.cmd vitest run src/__tests__/App.test.tsx -t "refreshes the current workspace tree without reopening the folder picker"`
  - `npm.cmd run typecheck`
  - `npm.cmd run test -- ExplorerPanel App` (still fails in existing `src/__tests__/App.test.tsx` for the unrelated assistant-settings hydration test)
- Blockers or notes:
  - No functional blocker for this issue.
  - The broader `App.test.tsx` suite still contains an unrelated pre-existing failure around obsolete assistant settings hydration.
