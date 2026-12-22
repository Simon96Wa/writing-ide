## What to build

Allow users to create a new file or folder via right-click on an Explorer folder row.

This should add a folder context menu with "New file" and "New folder" actions that reuse the same underlying create flow introduced in [issues/done/017-action-toolbar-new-file-folder.md](done/017-action-toolbar-new-file-folder.md).

## Acceptance criteria

- [x] Right-clicking a folder row opens a context menu anchored to that row.
- [x] Opening the context menu via right-click selects the clicked folder row so the user has clear visual context for the pending action.
- [x] The folder context menu contains actions for "New file" and "New folder".
- [x] Choosing either action starts the same placeholder + inline rename flow as the Explorer header toolbar.
- [x] The clicked folder is used as `targetParentId` even if another tree item is currently selected.
- [x] If the target folder is collapsed, it is expanded before the placeholder item is shown.
- [x] Invalid names and rename-abort behavior match the toolbar-based create flow exactly.
- [x] Interactive row controls that are not the context-menu trigger keep their existing behavior unchanged.
- [x] Keyboard navigation and non-context-menu Explorer interactions remain unchanged.

## Why this matters

- It matches common IDE Explorer behavior more closely.
- It makes nested file and folder creation faster because users can create in place.
- It builds on the same creation flow instead of introducing a second implementation path.

## Implementation Notes

- Scope this issue to folder-row context menus only. Empty-space, file-row, or workspace-root-only menu variants can follow later if needed.
- Reuse the shared Explorer create action from [issues/done/017-action-toolbar-new-file-folder.md](done/017-action-toolbar-new-file-folder.md) rather than duplicating placeholder injection, inline rename startup, validation, or persistence logic.
- Keep the context-menu layer UI-focused: identify the folder row, select it on right-click, open the menu, and dispatch the create intent with the clicked folder as parent.
- A lightweight custom menu/popover is acceptable. `react-complex-tree` does not need to provide the menu itself as long as row interactions stay compatible.
- Preserve compatibility with React Complex Tree row interactions, especially selection, expand/collapse, checkbox handling, and future inline row actions.

## Dependencies

- [issues/done/017-action-toolbar-new-file-folder.md](done/017-action-toolbar-new-file-folder.md)

## Related

- [issues/done/055-explorer-folder-toggle-on-row-click.md](done/055-explorer-folder-toggle-on-row-click.md)

## What was done

- Added a folder-row right-click context menu in the Explorer with `New file` and `New folder` actions.
- Reused the shared Explorer create flow so toolbar and context-menu creation now share the same placeholder injection, inline rename, validation, and abort behavior.
- Made right-click select the clicked folder row before opening the menu so the pending action has clear visual context.
- Added regression coverage for menu opening, right-click selection, target-parent override, and checkbox protection against accidental menu opening.

## Key decisions

- Kept the menu as a lightweight custom Explorer popover instead of trying to introduce a broader menu framework just for this slice.
- Scoped the context-menu entry point to folder rows only, as intended by the issue, while leaving file-row and empty-space menus for later slices.
- Prevented nested interactive controls such as the context checkbox from bubbling `contextmenu` events into the folder-row menu path.

## Files changed

- `app/src/components/ExplorerPanel.tsx`
- `app/src/styles/explorer.css`
- `app/src/setupTests.ts`
- `app/src/__tests__/ExplorerPanel.test.tsx`
- `issues/056-explorer-folder-context-menu-create.md`

## Verification

- `npm.cmd run test -- --run src/__tests__/ExplorerPanel.test.tsx`
- `npm.cmd run typecheck`

## Notes

- `npm.cmd run test` still reports existing failures outside this slice in assistant-settings and suggestions tests. The new Explorer context-menu coverage passes.

