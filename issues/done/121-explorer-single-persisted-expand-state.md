# Explorer: Persistierten Expand-State auf eine RCT-Quelle reduzieren

Labels: done

## What to build

Simplify Explorer folder expansion so RCT's controlled `expandedItems` is the sole source of truth. Preserve the current first-load behavior for the visible workspace root and persist user-driven folder state without maintaining the additional `collapsedRootItems` state.

The result must remain stable while creating, renaming, moving, deleting, refreshing, or switching workspaces.

## Audit reference

- [ADR 0004: React Complex Tree for Explorer interaction](../../docs/adr/0004-react-complex-tree-for-explorer-interaction.md)
- Finding A7: `collapsedRootItems` duplicates part of the RCT expand state and creates root-specific branches.

## Acceptance criteria

- [x] `expandedItems` is the only in-memory Explorer expansion state.
- [x] `collapsedRootItems` and root-specific expansion branches are removed.
- [x] A newly opened workspace shows its visible root expanded by default, while a user-collapsed root stays collapsed after reload.
- [x] Persisted expanded IDs cannot leak incorrectly between workspaces or leave the controlled view state pointing at absent items.
- [x] Creating a child expands its target parent; creating a folder keeps the new folder expanded, matching current behavior.
- [x] Existing pointer and keyboard expand/collapse behavior remains unchanged.
- [x] Tests cover first load, root collapse/reload, workspace switch, create flow expansion, and cleanup after a removed expanded folder.

## Blocked by

None - can start immediately.

## Implemented

- Replaced `openItems` and `collapsedRootItems` with a single controlled `expandedItems` state.
- Persist expansion state by workspace ID; newly encountered workspaces default to an expanded visible root.
- Filter removed IDs before passing state to React Complex Tree and migrate expanded folder paths after rename or move.
- Existing create flows continue to expand their target parent and newly created folders.

Files changed:

- `app/src/components/ExplorerPanel.tsx`
- `app/src/__tests__/ExplorerPanel.test.tsx`

Verification: `npm.cmd run test`, `npm.cmd run typecheck`.

Blockers/notes: None.
