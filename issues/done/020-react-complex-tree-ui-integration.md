## What to build

Integrate the React Complex Tree `Tree` component into the ExplorerPanel, replacing the current custom `TreeView` implementation. Enable folder expand/collapse with persistent state.

## Acceptance criteria

- [x] Replace current `TreeView` with RCT `Tree` component.
- [x] Folder expand/collapse works via RCT's built-in state.
- [x] Open folder state persists across page reloads.
- [x] Selection (clicking a file) opens it in the EditorPanel.
- [ ] Checkbox selection for files is preserved (not yet implemented - RCT approach different).

## Implementation Notes

The `Tree` component from RCT is used inside a `ControlledTreeEnvironment`:
- `data` - the tree items (via buildTreeData())
- `items` - passed to environment (Record<string, TreeItem>)
- `viewState` - controlled state for selection and expansion
- `onSelectItems`, `onExpandItem`, `onCollapseItem` - handlers

## Persisted State

Used `localStorage` to persist `openItems`:
- Key: `explorer-open-folders`
- Value: JSON array of folder IDs

## Progress

- [x] Replaced custom TreeView with RCT Tree + ControlledTreeEnvironment
- [x] Implemented folder expand/collapse with localStorage persistence
- [x] File selection opens file in EditorPanel
- [x] Exported buildTreeData, convertToRCTFormat, findNodeById for testing
- [x] Added CSS mock for tests
- [x] Removed TreeView export (tests updated to test buildTreeData directly)
- [x] Fixed CSS import path (style.css not styles.css)

## Dependencies

- [issues/done/016-react-complex-tree-integration.md](016-react-complex-tree-integration.md)

## Blocked by

- [issues/016-checkbox-selection-cascade.md](016-checkbox-selection-cascade.md) - checkbox selection needs RCT integration