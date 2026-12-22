# Explorer: Nicht bewegbare RCT-Items deklarativ kennzeichnen

Labels: done

## What was built

The Explorer tree-data adapter now declares permanent drag restrictions through React Complex Tree's `TreeItem.canMove` capability. The visible workspace root, synthetic RCT root, and temporary create placeholders are non-movable; regular filesystem files and folders retain the existing folder-only move policy.

## Audit reference

- [ADR 0004: React Complex Tree for Explorer interaction](../../docs/adr/0004-react-complex-tree-for-explorer-interaction.md)
- Finding A5: permanent DnD restrictions were primarily expressed in callbacks rather than item capabilities.
- [Completed Issue 117](117-explorer-drag-drop-move-files-folders.md)

## Acceptance criteria

- [x] The visible workspace root is emitted with `canMove: false`.
- [x] Every temporary Explorer create placeholder is emitted with `canMove: false`.
- [x] Regular real-workspace files and folders remain movable under the existing folder-only policy.
- [x] `canDrag` continues to reject read-only workspaces and multi-item drags.
- [x] `canDropAt` and Workspace/File Access validation remain in place for destination, descendant, and duplicate-name checks.
- [x] Pointer and keyboard DnD cannot initiate a drag for root or a placeholder.
- [x] Tests cover the item capability values and rejected root/placeholder DnD without regressing successful file and folder moves.

## Key decisions

- `canMove: false` supplements rather than replaces `canDrag` and destination validation: item identity is declarative, while workspace capability, selection count, and filesystem rules remain dynamic application policy.
- The RCT test double now honors `canMove`, ensuring tests exercise the declarative boundary rather than only callback guards.

## Files changed

- `app/src/components/ExplorerPanel.tsx`
- `app/src/utils/explorer-create-flow.ts`
- `app/src/setupTests.ts`
- `app/src/__tests__/ExplorerPanel.test.tsx`

## Verification

- `npm.cmd run test -- --run src/__tests__/ExplorerPanel.test.tsx` — 61 passing tests.
- `npm.cmd run typecheck` — passed.
- `npm.cmd run build` — passed.

## Blockers / notes for next iteration

None.
