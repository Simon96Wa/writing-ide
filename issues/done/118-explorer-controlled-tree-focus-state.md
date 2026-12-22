# Explorer: RCT-Fokuszustand vollständig kontrollieren

## What to build

Make the Explorer's React Complex Tree focus state an explicit controlled state, separate from the selected item and the active editor file. Keyboard navigation must update this state through RCT's `onFocusItem` callback and remain stable across rerenders caused by selection, workspace updates, or Explorer actions.

This is a focused reliability and accessibility slice. It does not change the product distinction between selecting a document, previewing it, and opening it as a locked editor tab.

## Audit reference

- [ADR 0004: React Complex Tree for Explorer interaction](../../docs/adr/0004-react-complex-tree-for-explorer-interaction.md)
- Finding A6: controlled `focusedItem` currently derives from `selectedItems[0]` without an `onFocusItem` handler.

## Acceptance criteria

- [x] `ExplorerPanel` owns a distinct `focusedItem` value for the controlled RCT `viewState`.
- [x] `ControlledTreeEnvironment.onFocusItem` updates that value for mouse and keyboard focus changes.
- [x] `selectedItems`, `focusedItem`, and the active editor file retain their intentionally different meanings.
- [x] Arrow-key navigation can move focus through visible Explorer items and the focused item remains correct after a rerender.
- [x] Existing single-click preview, double-click locked-open, folder expand/collapse, rename, and drag/drop behavior remain unchanged within the focused test slice.
- [x] The tree receives the accessibility label `Explorer`.
- [x] Tests cover keyboard focus movement and focus persistence after a controlled rerender.

## Done

- Added independent `focusedItem` state in `ExplorerPanel`; it is no longer derived from selection.
- Connected RCT's `onFocusItem` callback and retain a valid focus target when the workspace tree changes.
- Added `treeLabel="Explorer"` to the RCT tree.
- Extended the RCT test double with controlled focus and ArrowUp/ArrowDown behavior.
- Added an integration-style regression test: keyboard focus remains on `first.md` when an active editor file update rerenders the controlled tree.
- Restored a visible focus indicator for RCT's focused tree row; the previous Explorer CSS explicitly hid it.

## Key decisions

- Focus is intentionally not synchronized to `selectedItems` or `activeFileId`; RCT alone reports pointer and keyboard focus changes through `onFocusItem`.
- If a focused item disappears during a workspace update, focus falls back to the visible workspace root instead of referencing a stale item.

## Files changed

- `app/src/components/ExplorerPanel.tsx`
- `app/src/setupTests.ts`
- `app/src/__tests__/ExplorerPanel.test.tsx`
- `app/src/styles/explorer.css`

## Verification

- `npm.cmd run test -- --run src/__tests__/ExplorerPanel.test.tsx` passed during the focused implementation loop (49 tests).
- `npm.cmd run typecheck` passed.
- The subsequent complete suite reported 391 passing tests and one failure in the separate persisted expansion-state test for Issue 121 (`expands a new workspace root by default but preserves a user-collapsed root after reload`).

## Notes for next iteration

- Resolve the remaining full-suite failure as part of Issue 121; it concerns persisted root expansion and is outside this focus-state slice.
