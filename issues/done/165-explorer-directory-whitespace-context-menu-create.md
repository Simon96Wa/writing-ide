## Type

AFK

## What to build

Allow writers to open the Explorer creation context menu by right-clicking unused space within the expanded **Directories** section, including space beside, above, or below its visible entries. The menu offers `New file` and `New folder` and uses the same resolved Directory target and creation flow as the existing Directory-section creation controls.

Do not expose this entry point in the **Files** section or outside the Directory section. When the existing creation controls are unavailable—for example because no writable Directory target can be resolved or the sample workspace is read-only—the whitespace right-click must not open a creation menu.

## Acceptance criteria

- [x] Right-clicking unused space in the expanded Directories section opens the shared Explorer context menu at the pointer position.
- [x] The whitespace menu contains `New file` and `New folder` only when the existing creation controls are enabled for a resolved Directory target.
- [x] Selecting either action reuses the existing placeholder, inline-rename, validation, persistence, expansion, and reveal flow, targeting the same Directory as the existing creation controls.
- [x] Right-clicking unused space in the Files section, outside the Directories section, or while the Directories section is collapsed does not open a creation menu.
- [x] In a read-only sample workspace or whenever creation has no valid Directory target, right-clicking Directory whitespace does not open a creation menu.
- [x] Explorer regression tests cover whitespace positioning/targeting, creation-capability gating, and the excluded regions without changing folder-row, Directory-root, keyboard, or other Explorer interactions.

## Offline behavior

- [x] Locally usable parts work without network connectivity or a server.
- [x] The feature has no server-dependent actions and retains capability gating at the Explorer boundary.
- [x] The feature makes no requests and introduces no workspace or user-data cache.
- [x] Read-only workspace gating is covered; reconnection and server-unavailable states are not applicable to this local Explorer interaction.

## Existing capabilities

- Inspected libraries and project abstractions: React Complex Tree 2.6.1 owns Explorer tree interaction; `ExplorerPanel` owns section rendering and product-specific context-menu entry points.
- Reusable APIs, components, or utilities: `ContextMenu`, `startCreateFlow`, `resolveCreateTargetParentId`, `isCreateTargetInsideDirectory`, `workspaceCapabilities.canCreate`, and the existing ExplorerPanel test harness.
- Custom logic is necessary because React Complex Tree renders items but does not provide an application-specific context-menu target for unused section space.

## Blocked by

None - can start immediately.

## Labels

- needs-triage

## Implementation notes

- Added a Directory-section content surface that opens the shared context menu only from unused space while the section is expanded.
- Reused the existing resolved header creation target and `startCreateFlow`, so placeholder creation, validation, persistence, expansion, and reveal behavior remain unchanged.
- Kept Files, collapsed Directories, non-Directory targets, and sample/read-only workspaces gated out.
- Changed: `app/src/components/ExplorerPanel.tsx`, `app/src/styles/explorer.css`, and `app/src/__tests__/ExplorerPanel.test.tsx`.
- Verification: `npm run test -- --run src/__tests__/ExplorerPanel.test.tsx` passes (73 tests), `npm run typecheck` passes, and the required full `npm run test` feedback loop passes.
