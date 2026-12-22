## What to build

Refactor the Explorer panel component structure to separate concerns clearly:
- **TreeContainer**: holds the tree data state and communicates with React Complex Tree
- **FileNode**: renders a single row (icon + name + checkbox + actions)
- **ActionToolbar**: header buttons for create operations
- **Logic-Hook**: handles selection, cascade logic, filtering

## Acceptance criteria

- [ ] Component files are split into `ExplorerPanel/TreeContainer.tsx`, `FileNode.tsx`, `ActionToolbar.tsx`, `useSelection.ts`.
- [ ] Each component has a single responsibility.
- [ ] Tree data (JSON structure) lives in TreeContainer state.
- [ ] Selection/cascade logic is in `useSelection` hook.
- [ ] File type filtering (`.md`, `.pdf` only) is configurable in the hook.

## Architecture

```
ExplorerPanel/
â”œâ”€â”€ TreeContainer.tsx    # Tree data + RCT integration
â”œâ”€â”€ FileNode.tsx          # Single row rendering
â”œâ”€â”€ ActionToolbar.tsx     # Header with create buttons
â”œâ”€â”€ useSelection.ts       # Selection + cascade state
â””â”€â”€ index.tsx             # Composes all parts
```

## Blocked by

- [ ] [issues/done/016-react-complex-tree-integration.md](../done/016-react-complex-tree-integration.md)
- [ ] [issues/done/016-checkbox-selection-cascade.md](../done/016-checkbox-selection-cascade.md)

## Dependencies

- [issues/done/016-react-complex-tree-integration.md](../done/016-react-complex-tree-integration.md)
- [issues/done/016-checkbox-selection-cascade.md](../done/016-checkbox-selection-cascade.md)

