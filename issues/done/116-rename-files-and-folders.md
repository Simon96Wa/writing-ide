## What to build

Allow users to rename existing files and folders directly from the Explorer.

The rename flow should reuse the Explorer's existing row-level interaction patterns and React Complex Tree's inline rename UX where possible. The UI should feel like a normal IDE file tree: choose rename, edit the name in place, confirm with `Enter`, cancel with `Escape`.

## Problem

Users can already create and delete workspace items from the Explorer, but they cannot rename an existing file or folder without leaving the app or using the operating system file browser.

This breaks the expected file-management loop inside the IDE and makes small project-structure changes unnecessarily disruptive.

## Acceptance criteria

- [x] Right-clicking an Explorer file row shows a `Rename` action.
- [x] Right-clicking an Explorer folder row shows a `Rename` action.
- [x] Choosing `Rename` starts inline renaming for the selected item.
- [x] Pressing `Enter` confirms the rename and persists it to the workspace.
- [x] Pressing `Escape` or cancelling the inline edit leaves the original name unchanged.
- [x] Empty names, names containing `/`, and names starting with `.` are rejected with a user-visible error.
- [x] Duplicate names in the same folder are rejected with a user-visible error before or during persistence.
- [x] Renaming a file preserves its current file extension; the inline edit changes only the basename.
- [x] If the file being renamed has unsaved editor changes, those changes are saved silently before the rename is persisted.
- [x] Renaming a file keeps any open editor tab for that file open and updates the tab title/path.
- [x] Renaming the active file keeps it active after the rename.
- [x] Renaming a folder updates all affected open editor tabs whose files are inside that folder.
- [x] If a renamed folder contains open files with unsaved editor changes, those changes are saved silently before the folder rename is persisted.
- [x] Renaming a file or folder updates checked context files so checked state does not point at stale ids or paths.
- [x] Explorer selection and focus remain on the renamed item after a successful rename.
- [x] Rename actions are not shown in read-only/sample workspaces.
- [x] Rename failures surface a clear user-visible error and do not leave the Explorer, tabs, or checked-file state partially updated.
- [x] Browser File System Access implementation persists the rename through the workspace abstraction rather than from Explorer UI code.
- [x] Tests cover file rename, folder rename, validation failure, open-tab path updates, and checked-context cleanup.

## Technical approach

1. Add a rename operation to the workspace abstraction, for example `renameFile(fileId, newName)` and `renameFolder(folderId, newName)`, or one typed `renameItem(itemId, newName)`.
2. Implement browser persistence behind `browser-file-access.ts`.
3. Add a `Rename` item to the Explorer context menu.
4. Start React Complex Tree inline rename from that context-menu action.
5. On rename confirmation, validate the new name, persist through the workspace abstraction, refresh tree data, and update App-level state that references the old item.
6. Keep Explorer UI thin; App/workspace orchestration should own cross-state cleanup for tabs and checked context.

## Product decisions

- Rename applies to files and folders.
- File extensions are preserved; only the basename is editable.
- Duplicate names in the same folder are rejected with an error.
- Unsaved changes are saved silently before renaming affected files.
- No keyboard shortcut is included in the MVP.
- Rename is available from the Explorer context menu only, not from editor tabs.
- Read-only/sample workspaces do not show rename actions, aligned with existing context-menu gating.

## Out of scope

- Moving files or folders between directories.
- Drag-and-drop reorder or move.
- Bulk rename.
- Undo for rename.
- Rename from global command palette.
- Keyboard shortcut, for example `F2`.
- Rename from editor tabs.

## Dependencies

- [issues/done/017-action-toolbar-new-file-folder.md](017-action-toolbar-new-file-folder.md)
- [issues/done/095-explorer-context-menu-delete.md](095-explorer-context-menu-delete.md)

## Related

- [issues/archive/018-drag-drop-rename-move.md](../archive/018-drag-drop-rename-move.md)
- [issues/115-editor-list-indentation-via-tab.md](../115-editor-list-indentation-via-tab.md)

## Done

- Added `renameFile(fileId, newName)` and `renameFolder(folderId, newName)` to the workspace abstraction.
- Implemented browser File System Access rename through copy-then-delete, including recursive folder rename and duplicate-name rejection.
- Added Explorer context-menu `Rename` for real workspaces and reused inline rename for existing files/folders.
- Preserved file extensions by editing only the basename in the inline rename field.
- Saved dirty affected tabs silently before rename, then migrated open tabs, active tab, editor selection, and checked context ids to the renamed paths.

## Verification

- `npm.cmd run typecheck`
- `npm.cmd run test -- src/__tests__/browser-file-access.test.ts src/__tests__/ExplorerPanel.test.tsx src/__tests__/App.test.tsx`
