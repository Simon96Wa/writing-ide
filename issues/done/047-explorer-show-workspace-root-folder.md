## What to build

Show the workspace root folder itself as the first visible node in the Explorer tree instead of rendering only its children.

Today the tree starts "inside" the selected folder. That makes the hierarchy harder to read and creates ambiguity for features that act on the current parent, such as creating new files or folders at the workspace root.

## Acceptance criteria

- [x] The Explorer renders the selected workspace folder as a visible top-level tree item.
- [x] The workspace root item shows the folder name the user selected, not only its children.
- [x] The root item's children continue to render as the existing file/folder tree below it.
- [x] Expanding and collapsing the visible root item works like any other folder node.
- [x] Existing selection and file-opening behavior still works for descendants of the root item.
- [x] Checked-file behavior for descendants continues to work unchanged.
- [x] The change does not duplicate the workspace root in both header/body in a confusing way.

## Why this matters

- It makes the tree hierarchy easier to understand at a glance.
- It gives "create in root" actions a visible parent node in the tree.
- It aligns the Explorer more closely with common IDE file-tree expectations.

## Implementation Notes

- Review how `react-complex-tree` is currently mounted in [app/src/components/ExplorerPanel.tsx](../app/src/components/ExplorerPanel.tsx).
- The current setup uses `<Tree rootItem={tree.id} />`, which renders the children of the root item but not necessarily the root item itself as a visible node.
- Adjust the tree data or RCT integration so the selected workspace folder becomes a visible node in the rendered hierarchy.
- Keep the resulting tree model compatible with future create/rename actions from [issues/017-action-toolbar-new-file-folder.md](017-action-toolbar-new-file-folder.md).

## Dependencies

- [issues/done/020-react-complex-tree-ui-integration.md](020-react-complex-tree-ui-integration.md)

## Related

- [issues/017-action-toolbar-new-file-folder.md](017-action-toolbar-new-file-folder.md)

## What was done

- Added a synthetic hidden container item for `react-complex-tree` so the actual workspace directory renders as the first visible Explorer node.
- Kept descendant node IDs unchanged, which preserved existing file selection, preview/open, and checked-file behavior.
- Ensured the visible root starts expanded immediately on first render, while still allowing users to collapse it afterward.
- Added regression coverage for the new RCT root shape and for the app flow that now shows the workspace root button after folder selection.

## Key decisions

- Used a synthetic RCT parent item instead of changing real workspace node IDs, to stay compatible with existing descendants and future create/rename actions.
- Derived initial root expansion from view state so descendants remain clickable immediately after loading, without waiting for a later effect pass.

## Files changed

- `app/src/components/ExplorerPanel.tsx`
- `app/src/__tests__/ExplorerPanel.test.tsx`
- `app/src/__tests__/App.test.tsx`
- `app/src/setupTests.ts`
- `app/src/__mocks__/react-complex-tree.tsx`

## Verification

- `npm.cmd run test`
- `npm.cmd run typecheck`

## Notes

- No known blockers.

