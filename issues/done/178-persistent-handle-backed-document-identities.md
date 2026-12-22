# Establish persistent handle-backed Document identities

## Type

AFK

## What to build

Introduce a canonical **Document** identity at the workspace file-access boundary for every editable file represented by a File Entry or Favorite. The identity is resolved through filesystem-handle equality and persists as one IndexedDB record with its associated browser file handle; Local Storage may retain derived UI state but must not determine whether a Document is restorable. The identity replaces legacy path-derived and `file://` references on restoration. Opening a Favorite after its source Directory or File Entry closes must therefore restore the same Document without creating another Favorite, tab, or File Entry identity.

## Acceptance criteria

- [x] A File Entry and a Favorite resolved from the same editable file handle receive one canonical Document identity, while their visible Explorer views retain their existing labels and lifecycle actions.
- [x] A restorable Document's serializable metadata and its associated `FileSystemFileHandle` are stored together in IndexedDB as one recoverable record; Local Storage does not determine whether a Document or File Entry is restorable.
- [x] Opening a Favorite after its original File Entry or Directory closes creates or focuses a File Entry for that same Document; its star removes the existing Favorite and never creates a duplicate Favorite Tile.
- [x] Persisted legacy path-derived and `file://` File Entry/Favorite references migrate idempotently when their handles resolve to the same Document, retaining Favorite creation order and without duplicate tabs or checked context.
- [x] If IndexedDB persistence fails during identity creation or migration, the visible Explorer and editor state stay consistent and no partial Document record is retained.
- [x] Unavailable or permission-denied handles are not associated with a different Document and retain the established opening-error behavior.
- [x] Automated App, browser file-access, and persistence tests cover File Entry/Favorite identity resolution, IndexedDB-only Document restoration, close-and-reopen behavior, legacy migration, retained order, denied permission, and failed persistence.

## Offline behavior

- [x] Locally usable parts work without network connectivity or a server.
- [x] Server-dependent actions use the central `connectivity/capabilities` boundary.
- [x] Offline mode triggers no silent requests and does not cache workspace or user data without explicit control.
- [x] Offline, restoration, permission-denied, and unavailable-handle states are tested.

## Existing capabilities

- Inspected libraries and project abstractions: `WorkspaceFileAccess` owns browser filesystem access; `BrowserWorkspaceFileAccess` already compares handles with `isSameEntry`; `workspace-db` persists Directory, File Entry, and Favorite handles separately and can evolve to own combined Document records.
- Reusable APIs, components, or utilities: existing File Entry duplicate detection, Favorite add/open/restore operations, App Explorer-entry state, and App/browser-file-access persistence tests.
- Custom logic is necessary because: current `FileNode.id` values encode an Explorer path or File Entry view, so one physical file can still acquire competing identifiers after its source view closes or restoration rehydrates it. Current File Entry display metadata in Local Storage is also a second restoration signal and must migrate into the IndexedDB-backed Document record.

## Blocked by

- Issues 168-171 and 177 must complete review first because they establish the Favorite and File Entry persistence behavior this migration replaces.

## Implementation

- Added atomic IndexedDB `documents` records that keep a Document's canonical id, metadata, handle, File Entry state, Favorite order, and legacy aliases together.
- Replaced `file://` File Entry/Favorite identities at the browser file-access boundary with stable `document:` ids, matched with `isSameEntry`.
- Preserved path-based Directory rows for Explorer operations while resolving their tabs, Favorite state, and restored UI references to the canonical Document id.
- Migrated legacy IndexedDB File Entry/Favorite handle lists idempotently; Local Storage File Entry metadata now only selects the initial legacy shell and is cleared after restoration.
- Kept failed Document persistence transactional: in-memory identity changes happen only after IndexedDB writes complete.

## Files changed

- `app/src/workspace-db.ts`
- `app/src/utils/browser-file-access.ts`
- `app/src/utils/file-access.ts`
- `app/src/App.tsx`
- `app/src/components/ExplorerPanel.tsx`
- `app/src/types/file-system.ts`
- `app/src/onboarding/sample-workspace.ts`
- `app/src/__tests__/browser-file-access.test.ts`
- `app/src/__tests__/App.test.tsx`

## Verification

- `npm.cmd run test` — 610 passed, 1 skipped, 9 todo.
- `npm.cmd run typecheck` — passed.

## Notes for review

- No blocker. The legacy `files` and `favorites` IndexedDB records remain readable migration inputs, while new and restored Documents use the canonical `documents` store.
