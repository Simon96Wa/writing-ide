## What to build

Allow folders in the Explorer document tree to expand and collapse when the user clicks anywhere on the folder row, not only on the small arrow at the left.

Today folder toggling is limited to the disclosure icon. That makes the tree feel unnecessarily fiddly, especially for narrow rows and deeper nesting levels.

## Acceptance criteria

- [x] Clicking the label area of a folder row expands the folder when it is collapsed.
- [x] Clicking the label area of an expanded folder row collapses it again.
- [x] The existing arrow/disclosure control continues to work.
- [x] Clicking a file row keeps the existing file behavior unchanged.
- [x] Clicking the checkbox on a folder row only affects checked state and does not also toggle expand/collapse.
- [x] Clicking any future inline row action (for example create/rename affordances) does not also toggle expand/collapse.
- [x] Expanded folder state still persists exactly as before.
- [x] Keyboard navigation and keyboard-based expand/collapse behavior remain unchanged.

## Why this matters

- It matches common IDE tree behavior more closely.
- It makes the Explorer easier and faster to use.
- It reduces precision requirements for a very common interaction.

## Implementation Notes

- Review the current row rendering and click handling in [app/src/components/ExplorerPanel.tsx](../app/src/components/ExplorerPanel.tsx).
- Reuse the existing expand/collapse state flow instead of introducing a second source of truth.
- Treat the folder row as the primary toggle target, but keep interactive child controls opt-out via event handling where needed.
- Preserve the behavior introduced in [issues/done/036-single-click-preview-vs-double-click-lock.md](036-single-click-preview-vs-double-click-lock.md) for files.

## Dependencies

- [issues/done/020-react-complex-tree-ui-integration.md](020-react-complex-tree-ui-integration.md)

## Related

- [issues/done/047-explorer-show-workspace-root-folder.md](047-explorer-show-workspace-root-folder.md)
- [issues/017-action-toolbar-new-file-folder.md](017-action-toolbar-new-file-folder.md)

## What was done

- Added folder row click toggling inside `ExplorerPanel` by reusing the existing expand/collapse handlers instead of switching to a separate tree state path.
- Kept file clicks on the existing preview/locked flow and cleared pending preview timers before folder toggles so stale file previews do not fire after a folder click.
- Added regression coverage for row-click expand/collapse and for checkbox clicks not expanding folders.

## Key decisions

- Implemented folder row toggling in `onSelectItems` so the existing `react-complex-tree` arrow control and keyboard behavior remain intact.
- Preserved the special workspace-root expansion behavior by routing root row clicks through the same `collapsedRootItems` and persisted `openItems` logic already used elsewhere.

## Files changed

- `app/src/components/ExplorerPanel.tsx`
- `app/src/__tests__/ExplorerPanel.test.tsx`
- `issues/055-explorer-folder-toggle-on-row-click.md`

## Verification

- `npm.cmd run test`
- `npm.cmd run typecheck`

## Notes

- No known blockers.

