## What to build

Enable drag-and-drop file/folder renaming directly in the Explorer tree using React Complex Tree's built-in drag-and-drop API.

## Acceptance criteria

- [ ] User can drag a file or folder to a new location.
- [ ] Drop on a folder moves the item into that folder.
- [ ] Drop between items (before/after) reorders siblings.
- [ ] Move operation is reflected immediately in the tree.
- [ ] The actual file system is updated (File System Access API or server).

## Implementation Notes

React Complex Tree bietet `onDrop` callbacks:
- `onDrop`: receives dragged item and target folder
- Update tree data structure after successful move
- Call server API to persist the rename/move

## Edge Cases

- Dropping a folder onto itself â†’ reject
- Dropping onto a file (not a folder) â†’ reject
- Network failure during move â†’ show error, revert tree state

## Blocked by

- [ ] [issues/done/016-react-complex-tree-integration.md](../done/016-react-complex-tree-integration.md)

## Dependencies

- [issues/done/016-react-complex-tree-integration.md](../done/016-react-complex-tree-integration.md)

