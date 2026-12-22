## What to build

Extract a dedicated checked tree state module for the Explorer so cascade selection, partial folder state, and active-file exclusions are owned in one place instead of being embedded inside `ExplorerPanel`.

The slice is complete when the Explorer still behaves the same for users, but the checked tree rules can be exercised through a focused interface without rendering the full panel.

## Priority

High

## Type

AFK

## Acceptance criteria

- [x] The Explorer uses a dedicated module to compute checked state transitions for files and folders.
- [x] Folder toggles still cascade to descendants.
- [x] Partial checked state for folders is still derived correctly.
- [x] Active-file pinning and checked-file rendering continue to work in the Explorer UI.
- [x] Checked tree state logic handles temporary Explorer placeholder items without corrupting checked or partial-folder state.
- [x] Tests cover the checked tree state interface directly instead of relying only on exported Explorer helpers.

## Blocked by

None - can start immediately

## Context

`ExplorerPanel` currently mixes tree rendering, open-folder persistence, selection, cascade checking, and checked-state derivation. That makes the module shallow and harder to change safely when we add things like Ctrl-click selection or more Explorer actions.

Since issue `017` added Explorer create-flow placeholder items and inline rename handling, the checked-tree rules now also need to stay correct when temporary non-persisted tree items exist in the rendered tree.

## Notes

- Keep `react-complex-tree` as a UI adapter.
- Keep the current visible behavior stable while concentrating the checked-state rules into one implementation.
- The checked-state module should treat temporary creation placeholders as non-persisted UI items and avoid letting them affect descendant cascade results or partial-folder calculations.

## Related

- [issues/done/017-action-toolbar-new-file-folder.md](017-action-toolbar-new-file-folder.md)

## What was done

- Extracted Explorer checked-tree rules into `app/src/utils/explorer-checked-tree-state.ts` so cascade targets, partial state, placeholder exclusion, and active-file pinning are derived from one focused interface.
- Updated `ExplorerPanel` to consume the new module instead of keeping descendant traversal and partial-folder logic inline.
- Added direct module coverage in `app/src/utils/explorer-checked-tree-state.test.ts` for cascade targets, recursive partial state, active-file exclusion, and placeholder handling.

## Key decisions

- Kept `App` as the owner of the persisted `checkedFiles` set and made the new module pure, so the refactor stays UI-adjacent without introducing a second checked-state store.
- Treated both temporary placeholder items and the active file as excluded from checked-tree transitions, which keeps folder cascade and partial derivation aligned with the Explorerâ€™s pinned-file behavior.
- Allowed recursive partial derivation to bubble through nested folders so higher ancestors reflect checked grandchildren correctly through the shared module.

## Files changed

- `app/src/components/ExplorerPanel.tsx`
- `app/src/utils/explorer-checked-tree-state.ts`
- `app/src/utils/explorer-checked-tree-state.test.ts`
- `issues/done/042-explorer-checked-tree-state-module.md`

## Verification

- `npm.cmd run test`
- `npm.cmd run typecheck`

## Notes

- No known blockers.

