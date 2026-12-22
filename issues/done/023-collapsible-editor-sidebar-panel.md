## What to build

Add an editor panel as the second item in the sidebar menu that can be collapsed and expanded. Currently the layout has:
1. Explorer (first position)
2. Editor (second position, NEW)
3. Chat (third position)

The editor should appear as a collapsible panel in the sidebar, allowing users to toggle its visibility while keeping the 3-panel layout structure.

## Acceptance criteria

- [x] When collapsed, editor content is hidden but tabs remain accessible
- [x] When expanded, editor content is visible with proper sizing

## Implementation

Changes to `app/src/App.tsx`:
- Added `editor: boolean` to `CollapsedState` type
- Added `editorPanelRef` using `usePanelRef()` for the editor panel
- Updated initial collapsed state to track editor
- Updated `handleLayout` to sync editor collapsed state
- Updated `handleTogglePanel` to handle 'editor' panel ID
- Added editor toggle button to menu bar with pen icon SVG
- Made editor Panel collapsible with `panelRef={editorPanelRef}`

## Key decisions

- Used existing `collapsible` prop on Panel component
- Editor icon uses a pen/edit icon distinct from folder (explorer) and chat bubble icons
- State persistence reused existing `saveLayout` mechanism