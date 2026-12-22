# Derive Explorer Entries from a working set

## Type

AFK

## What to build

Introduce one application-owned Explorer Entry working-set Module that owns the File Entry and Directory collections, derives the Explorer tree, and concentrates persistence and pruning transitions. Opening, restoring, refreshing, and Close Explorer Entry must continue to present the Files section above Directories while reporting the affected Document views to the App.

## Acceptance criteria

- [x] The Explorer tree is derived from one working set instead of being maintained alongside separate `tree`, `directoryTrees`, and `fileEntries` state.
- [x] Opening a Directory, adding a Directory, opening a File Entry, PWA file launch, restoration, refresh, and Close Explorer Entry update the same working set and preserve their current visible behavior.
- [x] File Entries remain above Directories, and a Directory remains independently openable and closable as required by ADR 0010.
- [x] Persistence updates and unavailable-entry pruning occur in one place without losing unaffected Explorer Entries or Document views.
- [x] Sample-workspace capability behavior, Favorites, checked context, and the active Document indication retain their current behavior.
- [x] Focused working-set transition tests cover restore, add, replace, remove, refresh, and unavailable entries; App workflows verify the integrated Explorer behavior.

## Offline behavior

- [x] Explorer Entry transitions remain local and require no network connectivity.
- [x] Refresh continues to use only the workspace file-access Seam and respects sample-workspace capabilities.
- [x] Offline mode does not cache Document content or trigger silent server requests.
- [x] Unavailable handles retain the established local error and cleanup behavior.

## Existing capabilities

- Inspected libraries and project abstractions: `createExplorerTree`, `WorkspaceFileAccess`, browser and sample Adapters, persisted Explorer metadata, and the multi-entry model from ADR 0010 already provide the required behavior.
- Reusable APIs, components, or utilities: existing Explorer refresh snapshots, File Entry replacement metadata, and App mutation callbacks can be concentrated behind the working-set Module.
- Custom logic is necessary because the App currently synchronizes three overlapping tree representations and mutable refs across many transitions.

## Implementation notes

- Added `ExplorerWorkingSet`, the application-owned source for independently opened Directories and File Entries. Its derived tree always renders Files before Directories and avoids duplicate document rows when a Directory already exposes a File Entry.
- Routed restore, directory and file opening, PWA launch, refresh, replacement, and close transitions through the working set. The visible tree is now a derivation rather than React state; Favorites, checked context, tabs, and persistence adapters keep their existing seams.
- Added focused node-environment transition tests for restore/derivation, Directory and File Entry addition, replacement, removal, and refreshed unavailable entries. The App integration composition workflow remains covered by `App.test.tsx`.

## Files changed

- `app/src/App.tsx`
- `app/src/utils/explorer-working-set.ts`
- `app/src/utils/explorer-working-set.test.ts`

## Verification

- `npm.cmd --prefix app run test` (51 files passed; 571 tests passed, 7 skipped)
- `npm.cmd --prefix app run typecheck`
- `git diff --check`

## Blocked by

- #178 - Establish persistent handle-backed Document identities.
- #179 - Share Document state across Explorer views.
- #180 - Retain Document identity through rename and move.

## Labels

- needs-triage
- architecture
- explorer
