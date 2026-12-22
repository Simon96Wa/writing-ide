## What to build

Add a delete action to the Explorer context menu so users can remove files and folders directly from the tree.

This should build on the same row-level context-menu entry point introduced for [issues/056-explorer-folder-context-menu-create.md](056-explorer-folder-context-menu-create.md), but keep delete behavior as a separate implementation slice because it requires new workspace, editor, and tree cleanup flows.

## Acceptance criteria

- [x] Right-clicking an Explorer file row opens a context menu with a `Delete` action.
- [x] Right-clicking an Explorer folder row opens a context menu with a `Delete` action.
- [x] Opening the context menu via right-click selects the clicked row so the user has clear visual context for the pending action.
- [x] Choosing `Delete` for a file removes that file from the workspace and refreshes the Explorer tree.
- [x] Choosing `Delete` for a folder removes that folder and all nested children from the workspace and refreshes the Explorer tree.
- [x] Folder deletion requires an explicit confirmation step before the workspace is mutated.
- [x] The delete confirmation uses the same layout and interaction pattern as the confirmation shown when closing an open tab with unsaved changes.
- [x] The delete confirmation reuses the existing unsaved-changes confirmation components where possible instead of introducing a visually separate confirmation UI.
- [x] If the active editor tab points to a deleted file, the app closes that tab and falls back to a safe remaining tab or empty-editor state.
- [x] If a deleted folder contains open tabs, all affected tabs are closed cleanly.
- [x] If a deleted file or folder contains checked context files, those entries are removed from checked state.
- [x] Explorer selection and focus fall back to a sensible surviving item after deletion instead of pointing at a missing node.
- [x] Keyboard navigation and non-context-menu Explorer interactions remain unchanged.
- [x] Delete failures surface a clear user-visible error and do not leave the Explorer, editor, or checked-file state partially broken.

## Why this matters

- It matches common IDE Explorer behavior more closely.
- It lets users manage their workspace in place without leaving the tree.
- It complements the existing create flow so the Explorer supports the core file lifecycle end to end.

## Implementation Notes

- Keep this issue separate from [issues/056-explorer-folder-context-menu-create.md](056-explorer-folder-context-menu-create.md). The menu surface can be shared, but delete should not expand the scope of the create slice.
- Extend the workspace abstraction first. `WorkspaceFileAccess` currently supports create operations but has no delete API yet.
- Prefer one explicit workspace seam for deletion, for example `deleteFile(fileId)` and `deleteFolder(folderId)` or an equivalent well-typed shared delete contract.
- Keep browser file-system handling behind the workspace abstraction. Do not let Explorer UI code manipulate `FileSystemHandle` objects directly.
- Treat folder deletion as recursive workspace mutation with app-state cleanup, not as a tree-only UI removal.
- Define and test post-delete cleanup for:
  - open editor tabs
  - active file selection
  - checked context files
  - Explorer selected/focused item
- Use an explicit confirmation affordance for folders. This should match the existing confirmation experience for closing an open tab with unsaved changes, including layout, action ordering, and dismissal behavior where applicable.
- Reuse the existing unsaved-changes confirmation components for delete confirmation where possible. If small copy or button-label differences are needed, parameterize the shared component instead of forking the UI.
- File deletion confirmation is optional for MVP if the interaction still feels deliberate, but folder deletion confirmation is required.

## Out of scope

- Multi-select bulk delete
- Undo / trash / recycle-bin semantics
- Keyboard shortcut delete integration
- Rename, duplicate, or move actions in the same context menu

## Dependencies

- [issues/056-explorer-folder-context-menu-create.md](056-explorer-folder-context-menu-create.md)

## Related

- [issues/done/017-action-toolbar-new-file-folder.md](017-action-toolbar-new-file-folder.md)
- [issues/done/055-explorer-folder-toggle-on-row-click.md](055-explorer-folder-toggle-on-row-click.md)

## Done

- Added `deleteFile(fileId)` and `deleteFolder(folderId)` to `WorkspaceFileAccess`, with browser file-system deletion implemented through `FileSystemDirectoryHandle.removeEntry`.
- Added Explorer context-menu `Delete` for file and folder rows, preserving right-click selection behavior.
- Added App-level delete orchestration that refreshes the tree, closes affected open tabs, falls back to a surviving active tab or empty editor, clears checked context files, and surfaces delete failures.
- Extracted and reused `EditorConfirmDialog` from the existing unsaved tab-close confirmation so folder deletion uses the same layout and action styling.
- File and folder deletion now both require explicit confirmation before workspace mutation.

## Files changed

- `app/src/App.tsx`
- `app/src/components/ExplorerPanel.tsx`
- `app/src/components/EditorPanel.tsx`
- `app/src/utils/file-access.ts`
- `app/src/utils/browser-file-access.ts`
- `app/src/workspace-capabilities.ts`
- `app/src/onboarding/sample-workspace.ts`
- `app/src/__tests__/App.test.tsx`
- `app/src/__tests__/ExplorerPanel.test.tsx`
- `app/src/__tests__/browser-file-access.test.ts`
- `app/src/__tests__/App.chat-persistence.test.tsx`
- `app/src/feedback/project-feedback.test.ts`

## Verification

- `npm.cmd run test`
- `npm.cmd run typecheck`

## Notes

- No blockers.
