## What to build

Add an ActionToolbar to the Explorer panel header with buttons for creating new files and folders directly from the tree UI.

The creation flow should use React Complex Tree's native inline rename UX instead of a custom naming dialog.

## Acceptance criteria

- [x] Toolbar with `+` icon for new file creation.
- [x] Toolbar with folder `+` icon for new folder creation.
- [x] Toolbar buttons expose clear hover tooltips and accessible labels for "New file" and "New folder".
- [x] Clicking a create action injects a temporary placeholder item into the tree and immediately starts RCT inline rename for that item.
- [x] The target parent is resolved as: selected directory, otherwise parent of the selected file, otherwise root.
- [x] If the target parent is collapsed, it is expanded before the placeholder item is shown.
- [x] Only one placeholder creation item can exist at a time.
- [x] New file creation persists the file after successful rename, keeps it selected in the tree, and opens it directly in the editor.
- [x] New folder creation persists the folder after successful rename, keeps it selected in the tree, and leaves it expanded in the tree.
- [x] Invalid names are rejected with a user-visible toast. MVP validation rules: empty name, containing `/`, or starting with `.`.
- [x] If inline rename is aborted via `Escape` or blur, the placeholder item is removed from the tree.
- [x] The implementation does not bind Explorer create actions directly to browser-only file system handles or APIs.
- [x] The create flow is implemented independently from the toolbar trigger so future Explorer entry points (for example folder context menus) can reuse the same placeholder, rename, validation, and persist behavior.

## UI Layout

```text
+---------------------------------+
| EXPLORER            [+] [F+]    |
+---------------------------------+
| > src/                          |
|   > components/                 |
|     Editor.tsx                  |
+---------------------------------+
```

## Implementation Notes

Creation should use RCT's native rename flow:

1. Toolbar button resolves `targetParentId`.
2. Inject a temporary placeholder item into the tree data under `targetParentId`.
3. Expand `targetParentId` if needed and call `treeRef.startRenamingItem(newItemId)`.
4. Persist inside `onRenameItem(item, name)`:
   - Validate name.
   - On validation error: show toast and remove the placeholder item.
   - On success for files: call create action, replace placeholder with the persisted item, keep it selected, and open it in the editor.
   - On success for folders: call create action, replace placeholder with the persisted item, keep it selected, and keep the folder expanded.
5. If rename is aborted, remove the placeholder item.

Implementation should stay aligned with [ADR 0001: Workspace access boundary](../../docs/adr/0001-workspace-access-boundary.md):

- Explorer UI should call abstract workspace/file creation actions such as `createFile(parentId, name)` and `createFolder(parentId, name)`.
- Do not couple the Explorer create flow to browser-only File System Access API objects such as `FileSystemFileHandle`.
- Data passed between tree state, UI state, and create actions should remain IPC-serializable.
- The trigger source should stay thin. Resolve target parent and invoke a shared Explorer create flow instead of embedding all creation logic directly inside the toolbar button handlers.

Keyboard-first creation flow is explicitly out of scope for this MVP and can be added later.

Folder context-menu creation is out of scope for this issue and should land as a follow-up once the shared create flow exists.

## Blocked by

- [ ] [issues/016-react-complex-tree-integration.md](016-react-complex-tree-integration.md)

## Dependencies

- [issues/016-react-complex-tree-integration.md](016-react-complex-tree-integration.md)

## Related

- [issues/056-explorer-folder-context-menu-create.md](../056-explorer-folder-context-menu-create.md)

## Done notes

- Added shared Explorer create-flow utilities so target resolution, placeholder injection, and validation are reusable beyond the toolbar trigger.
- Extended the workspace abstraction with `createFile(parentId, name)` and `createFolder(parentId, name)` to keep the Explorer IPC-ready and decoupled from browser-only handles.
- Implemented the Explorer action toolbar, inline rename create flow, validation toast, and abort cleanup in the panel layer.
- Updated browser workspace access plus tests/mocks so file and folder creation persist through the abstraction and refresh the tree.

## Files changed

- `app/src/App.tsx`
- `app/src/components/ExplorerPanel.tsx`
- `app/src/utils/browser-file-access.ts`
- `app/src/utils/explorer-create-flow.ts`
- `app/src/utils/file-access.ts`
- `app/src/styles/explorer.css`
- `app/src/styles/panel.css`
- `app/src/setupTests.ts`
- `app/src/__tests__/App.test.tsx`
- `app/src/__tests__/ExplorerPanel.test.tsx`
- `app/src/__tests__/browser-file-access.test.ts`

## Verification

- `npm run test`
- `npm run typecheck`


