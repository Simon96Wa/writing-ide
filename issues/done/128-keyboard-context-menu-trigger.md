# Kontextmenüs per Tastatur öffnen

Labels: done

## What was built

Keyboard-only users can now open Explorer and editor-tab context menus with the platform-standard `Shift+F10` and `ContextMenu` keys. Menus open beneath the focused trigger and continue to use the shared primitive's clamped viewport positioning, initial action focus, dismissal, and focus restoration.

## Related work

- [Issue 122: shared accessible context menu](122-shared-accessible-context-menu.md)
- [ADR 0004: React Complex Tree for Explorer interaction](../../docs/adr/0004-react-complex-tree-for-explorer-interaction.md)

## Acceptance criteria

- [x] With an Explorer tree row focused, `Shift+F10` and `ContextMenu` open that row's Explorer context menu.
- [x] With an editor tab focused, the same keys open that tab's context menu.
- [x] The menu opens near the focused trigger's bounding rectangle and remains viewport-safe through the shared menu primitive.
- [x] Opening through the keyboard selects the Explorer target exactly as a pointer right-click does.
- [x] The first enabled menu action receives focus immediately.
- [x] `Escape` and outside-pointer dismissal preserve the existing focus-return behavior.
- [x] No menu opens for disabled/excluded targets, such as Explorer create placeholders or capability-gated actions.
- [x] Tests cover both keyboard triggers for Explorer and tabs, target selection, positioning, focus, and disabled cases.

## Key decisions

- `ContextMenu` exports the shared keyboard-trigger predicate and trigger-rectangle positioning helper, preventing Explorer and editor tabs from drifting in shortcut behavior.
- Explorer resolves the keyboard target from the focused DOM row first and falls back to RCT's controlled focus state; this keeps placeholders excluded even while inline creation is active.
- Plain `F10` remains unhandled, preserving platform and browser behavior.

## Files changed

- `app/src/components/ContextMenu.tsx`
- `app/src/components/ExplorerPanel.tsx`
- `app/src/components/EditorPanel.tsx`
- `app/src/__tests__/ExplorerPanel.test.tsx`
- `app/src/__tests__/EditorPanel.test.tsx`

## Verification

- `npm.cmd run test -- --run src/__tests__/ExplorerPanel.test.tsx src/__tests__/EditorPanel.test.tsx src/components/ContextMenu.test.tsx` — 118 passing tests.
- `npm.cmd run typecheck` — passed.
- `npm.cmd run build` — passed.

## Blockers / notes for next iteration

None.
