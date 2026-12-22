# Gemeinsames zugängliches Context Menu für Explorer und Editor Tabs

Labels: done

## What was built

A shared `ContextMenu` primitive now renders both Explorer and editor-tab menus. Each surface keeps its domain-local action definitions while the primitive provides portal rendering, initial focus, keyboard navigation, dismissal, focus restoration, and viewport-safe positioning.

## Audit reference

- [ADR 0004: React Complex Tree for Explorer interaction](../../docs/adr/0004-react-complex-tree-for-explorer-interaction.md)
- Finding A4: the Explorer's custom `role="menu"` previously lacked initial focus, arrow-key navigation, focus return, and viewport collision handling.

## Acceptance criteria

- [x] Explorer and editor-tab menus use one shared context-menu behavior/component, while action definitions remain local to their domain.
- [x] Opening a menu places keyboard focus on its first enabled action.
- [x] Arrow keys move between enabled menu actions; Enter/Space triggers the focused action through the native menu button semantics.
- [x] Escape and outside-pointer dismissal close the menu and restore focus to the triggering item when it still exists.
- [x] Menu positioning is clamped so it remains visible at the right and bottom viewport edges.
- [x] Explorer right-click still selects the target row before dispatching its action.
- [x] Existing menu actions, read-only gating, delete confirmation, and tab behavior remain unchanged.
- [x] Tests cover keyboard operation, dismissal/focus restoration, viewport-edge positioning, Explorer selection, and editor-tab compatibility.

## Key decisions

- Action definitions stay in `ExplorerPanel` and `EditorPanel`; the shared primitive owns only generic menu interaction behavior.
- Focus is returned only for non-action dismissal. Menu actions retain their existing behavior, such as moving focus to inline rename or opening a delete confirmation.
- The component uses native buttons for robust Enter/Space activation and adds roving Arrow/Home/End navigation.

## Files changed

- `app/src/components/ContextMenu.tsx`
- `app/src/components/ContextMenu.test.tsx`
- `app/src/components/ExplorerPanel.tsx`
- `app/src/components/EditorPanel.tsx`
- `app/src/styles/explorer.css`

## Verification

- `npm.cmd run test -- --run src/components/ContextMenu.test.tsx src/__tests__/ExplorerPanel.test.tsx src/__tests__/EditorPanel.test.tsx` — 111 passing tests.
- `npm.cmd run typecheck` — passed.
- `npm.cmd run build` — passed.
- `npm.cmd run lint` still reports 129 pre-existing errors across unrelated application code and test mocks; none was reported in the files changed for this issue.

## Blockers / notes for next iteration

None.
