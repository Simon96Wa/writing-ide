## What to build

Allow users to move files and folders inside the Explorer via drag and drop onto folders.

The interaction should feel like a normal IDE file tree for the core move case: a user can drag a file or folder onto another folder, and the workspace is updated on disk after a valid drop.

## Problem

Users can create, rename, and delete files/folders from the Explorer, but they still cannot reorganize the project structure without leaving the app.

This breaks the in-app file-management loop and makes common writing-project maintenance, such as moving chapters into folders or grouping research files, unnecessarily disruptive.

## Acceptance criteria

- [x] Dragging an Explorer file onto a folder moves the file into that folder.
- [x] Dragging an Explorer folder onto another folder moves the folder and its nested contents into that folder.
- [x] Dropping between items is not enabled in the MVP.
- [x] Dragging the visible workspace root item is not allowed.
- [x] Dragging temporary placeholder items from create flow is not allowed.
- [x] Dropping an item into itself or into one of its own descendants is rejected.
- [x] Dropping into a folder that already contains an item with the same name is rejected with a user-visible error.
- [x] Read-only/sample workspaces do not enable drag and drop.
- [x] A successful move refreshes the Explorer tree and keeps selection/focus on the moved item.
- [x] Moving an open file keeps its editor tab open and updates the tab title/path.
- [x] Moving a folder updates all affected open editor tabs whose files are inside that folder.
- [x] If moved files have unsaved editor changes, those changes are saved silently before the move is persisted.
- [x] Moving a file or folder updates checked context files so checked state does not point at stale ids or paths.
- [x] Move failures surface a clear user-visible error and do not leave Explorer, tabs, or checked-file state partially updated.
- [x] Tests cover file move, folder move, invalid descendant drop, duplicate-name rejection, open-tab path updates, and checked-context cleanup.

## Research: React Complex Tree drag and drop

The project already uses `react-complex-tree` `2.6.1` through `ControlledTreeEnvironment` in `ExplorerPanel`.

React Complex Tree supports drag and drop out of the box, but it is disabled by default. The relevant built-in capabilities are:

- `canDragAndDrop`: enables drag/drop behavior in the tree environment.
- `canDropOnFolder`: allows dropping onto items with `isFolder: true`; this is the most important capability for moving files/folders into folders.
- `canReorderItems`: allows dropping between siblings to reorder/move within a parent.
- `canDropOnNonFolder`: allows dropping onto non-folder items. This should stay disabled for the Explorer because files are not containers.
- `canDrag(items)`: lets the app decide which selected items can start a drag.
- `canDropAt(items, target)`: lets the app decide whether a specific drop target is valid.
- `canDropBelowOpenFolders`: changes behavior at the bottom edge of open folders so users can drop below the folder instead of into it.
- `onDrop(items, target)`: callback where the app receives the dragged items and the RCT drop target.

RCT also supports multi-item drag when multiple items are selected, plus keyboard drag/drop via `CTRL + D`, arrow keys, `Enter`, and `Escape`. For the MVP, keep bulk move out of scope unless it falls out cheaply from RCT's selected-items model.

Sources:

- React Complex Tree drag/drop guide: https://rct.lukasbach.com/docs/guides/drag-and-drop/
- `TreeCapabilities` API: https://rct.lukasbach.com/docs/api/interfaces/TreeCapabilities/
- `TreeChangeHandlers.onDrop` API: https://rct.lukasbach.com/docs/api/interfaces/TreeChangeHandlers/

## Decision

Use a folder-only drop MVP.

Enable `canDragAndDrop` and `canDropOnFolder`; implement `canDrag`, `canDropAt`, and `onDrop`.

Reasons:

- Matches the most important user expectation: move item into a folder.
- Keeps the first implementation slice small.
- Avoids needing to define persistent sibling order while the tree is currently path/name based.
- Fits the current workspace model, where file/folder identity is path based and the tree is rebuilt from disk.

Rejected for MVP:

- Between-item drop/reordering, because it implies a product decision about persistent sibling ordering that does not exist yet.
- Dropping onto non-folder items, because files are not containers.
- Custom drag/drop outside RCT, because RCT already provides pointer and keyboard drag/drop behavior.

Future option:

- Add between-item drop later only if the Explorer gets a clear ordering model or if the drop is defined purely as "move into this parent" without promising visual order persistence.

## Technical approach

1. Add move operations to the workspace abstraction, for example:
   - `moveFile(fileId, targetParentId): Promise<FileNode>`
   - `moveFolder(folderId, targetParentId): Promise<DirectoryNode>`
2. Implement browser persistence behind `browser-file-access.ts` using copy-then-delete semantics, similar to the current rename implementation.
3. Add App-level orchestration for move:
   - save affected dirty tabs before moving
   - persist the move through workspace access
   - refresh the tree
   - migrate open tabs, active tab, editor selection, and checked context ids from old paths to new paths
4. Enable RCT DnD in `ExplorerPanel` only when `workspaceCapabilities` allow mutation:
   - `canDragAndDrop={true}`
   - `canDropOnFolder={true}`
   - leave `canReorderItems` disabled
   - leave `canDropOnNonFolder` disabled
5. Add `canDrag` to block workspace root, placeholders, and read-only workspaces.
6. Add `canDropAt` to validate:
   - target is a folder
   - source is not root
   - source is not dropped into itself or a descendant
   - duplicate target name is not already present
7. Add `onDrop` to translate RCT's folder-item `DraggingPosition` into an app-level `targetParentId` and call the App move handler.
8. Keep Explorer UI thin; App/workspace orchestration should own cross-state cleanup for tabs and checked context.

## Product decisions

- Move applies to files and folders.
- The workspace root itself cannot be moved.
- Read-only/sample workspaces do not enable drag and drop.
- Duplicate target names are rejected.
- Unsaved changes are saved silently before moving affected files.
- Bulk/multi-select drag is not part of the MVP, even though RCT can initiate multi-item drag.
- Between-item drop/reordering is intentionally not part of the MVP.

## Out of scope

- Cross-workspace drag and drop.
- Dragging files from the operating system into the app.
- Dragging files from the app to the operating system.
- Multi-item bulk move.
- Between-item drop/reordering.
- Custom persisted sibling ordering independent of filesystem sorting.
- Undo for move.
- Drag/drop in editor tabs.

## Dependencies

- [issues/done/020-react-complex-tree-ui-integration.md](done/020-react-complex-tree-ui-integration.md)
- [issues/done/043-workspace-file-access-module.md](done/043-workspace-file-access-module.md)
- [issues/done/095-explorer-context-menu-delete.md](done/095-explorer-context-menu-delete.md)
- [issues/done/116-rename-files-and-folders.md](done/116-rename-files-and-folders.md)

## Related

- [issues/archive/018-drag-drop-rename-move.md](archive/018-drag-drop-rename-move.md)
- [React Complex Tree drag/drop guide](https://rct.lukasbach.com/docs/guides/drag-and-drop/)

## Done

- Added `canMove` workspace capabilities so real workspaces can enable DnD and sample/read-only workspaces stay gated.
- Added `moveFile(fileId, targetParentId)` and `moveFolder(folderId, targetParentId)` to the workspace abstraction.
- Implemented Browser File System Access moves with copy-then-delete persistence and recursive folder copy.
- Wired React Complex Tree folder-only DnD in `ExplorerPanel` via `canDragAndDrop`, `canDropOnFolder`, `canDrag`, `canDropAt`, and `onDrop`.
- Kept between-item drop/reordering and non-folder drop disabled for the MVP.
- Added App-level move orchestration that saves dirty affected tabs, refreshes the tree, and migrates open tabs, active tab, editor selection, and checked context ids.
- Expanded RCT test doubles to support controlled drag/drop simulation.

## Files changed

- `app/src/App.tsx`
- `app/src/components/ExplorerPanel.tsx`
- `app/src/utils/file-access.ts`
- `app/src/utils/browser-file-access.ts`
- `app/src/workspace-capabilities.ts`
- `app/src/onboarding/sample-workspace.ts`
- `app/src/setupTests.ts`
- `app/src/__mocks__/react-complex-tree.tsx`
- `app/src/__tests__/App.test.tsx`
- `app/src/__tests__/ExplorerPanel.test.tsx`
- `app/src/__tests__/browser-file-access.test.ts`
- `app/src/__tests__/App.chat-persistence.test.tsx`
- `app/src/feedback/project-feedback.test.ts`

## Verification

- `npm.cmd run typecheck`
- `npm.cmd run test -- src/__tests__/browser-file-access.test.ts src/__tests__/App.test.tsx`
- `npm.cmd run test -- src/__tests__/ExplorerPanel.test.tsx`
- `npm.cmd run test`
