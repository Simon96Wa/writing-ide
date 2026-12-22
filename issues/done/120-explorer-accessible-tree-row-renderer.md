# Explorer: Tree-Zeilen mit Checkboxen semantisch und zugänglich rendern

Labels: done

## What was built

The Explorer now provides a focused React Complex Tree `renderItem`. The checked-context checkbox and active-file pin are siblings of RCT's interactive tree element rather than descendants of its button. The normal title renderer is limited to the icon and label.

## Audit reference

- [ADR 0004: React Complex Tree for Explorer interaction](../../docs/adr/0004-react-complex-tree-for-explorer-interaction.md)
- Finding A8: `renderItemTitle` previously inserted a native checkbox into RCT's default button.

## Acceptance criteria

- [x] Explorer rows use a custom RCT `renderItem` that places the checkbox outside the tree item's interactive button.
- [x] RCT-provided item container, interactive element, arrow, and rename props are forwarded so tree roles, ARIA attributes, keyboard navigation, expand/collapse, rename, and DnD continue to work.
- [x] The checkbox toggles checked-context state without selecting/opening the file or toggling a folder.
- [x] The active-file pin, checkbox, file/folder icon, label, placeholder, and rename input retain their shared column alignment.
- [x] Inline rename still confirms with Enter and aborts with Escape or blur.
- [x] Path tooltips and right-click context-menu actions remain available on normal rows.
- [x] Tests verify that no checkbox is nested in a button and cover the unaffected tree interactions above.

## Key decisions

- The custom renderer preserves RCT's structural and interaction props and uses its non-button interactive container while an item is renamed.
- Existing checked-context state remains independent of RCT selection state.
- The RCT test double now renders `renderItem`, so the new DOM boundary is covered by integration-style tests.

## Files changed

- `app/src/components/ExplorerPanel.tsx`
- `app/src/styles/explorer.css`
- `app/src/setupTests.ts`
- `app/src/__tests__/ExplorerPanel.test.tsx`

## Verification

- `npm.cmd run test -- --run src/__tests__/ExplorerPanel.test.tsx` — 59 passing tests.
- `npm.cmd run typecheck` — passed.
- `npm.cmd run test` exceeded the 60-second command limit after a single `EditorPanel` test failure; the test passed when run in isolation immediately afterward. No Issue-120-related failure was reported.

## Blockers / notes for next iteration

None.
