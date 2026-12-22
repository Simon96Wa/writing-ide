# Keep the Explorer visible after creating an item

## Type

AFK

## What to build

Fix the Explorer creation workflow so that creating a File or Folder inside a writable Directory leaves the Writing IDE fully rendered and usable. The new item must appear in its target location, while all pre-existing Explorer Entries, Folder rows, and application panels remain visible without requiring a browser reload.

## Acceptance criteria

- [x] Creating a File from a Directory root or Folder adds the File to that target and leaves the full Explorer and the rest of the Writing IDE visible and interactive.
- [x] Creating a Folder from a Directory root or Folder adds the Folder to that target and leaves the full Explorer and the rest of the Writing IDE visible and interactive.
- [x] After either successful creation, existing Explorer Entries and visible tree items remain rendered; the application must not show a blank/white screen or an empty Explorer state.
- [x] A browser reload is not required to continue using the Writing IDE after a successful creation.
- [x] Automated regression coverage exercises the visible end-to-end File and Folder creation flows and detects a rendering failure after their workspace mutations.

## Offline behavior

- [x] File and Folder creation remains locally usable without network connectivity or a server.
- [x] Server-dependent actions use the central `connectivity/capabilities` boundary.
- [x] Offline mode triggers no silent requests and does not cache workspace or user data without explicit control.
- [x] Offline, reconnection, and server-unavailable states are tested.

## Existing capabilities

- Inspected libraries and project abstractions: `ExplorerPanel` owns the create placeholder and submit flow; `App` delegates creation to `WorkspaceFileAccess`; `browser-file-access` implements the browser File System Access API mutation.
- Reusable APIs, components, or utilities: `onCreateFile`, `onCreateFolder`, `explorer-create-flow`, `createExplorerTree`, and the existing ExplorerPanel test harness cover the current end-to-end path.
- Custom logic is necessary because: the current successful create transition can leave the visible Explorer/application rendering unavailable, despite the filesystem mutation completing.

## Blocked by

None - completed.

## Implementation notes

React Complex Tree kept an accessibility reference to the temporary create/rename item for one render after that item was removed from the Explorer data. Its live-description path then passed `undefined` to the title callback, and the callback crashed on `undefined.isFolder`, unmounting the complete Writing IDE.

The Explorer now returns an empty title for this transient missing item, retaining the normal File basename and Folder name behavior for all existing entries. The App create callbacks also retain the current Directory-tree replacement transition.

### Files changed

- `app/src/components/ExplorerPanel.tsx`
- `app/src/App.tsx`
- `app/src/__tests__/ExplorerPanel.test.tsx`
- `app/src/__tests__/App.test.tsx`

### Verification

- Explorer and App suites: 237 passed, 1 skipped, 5 todo.
- `npm.cmd run typecheck`: passed.
- `npm.cmd run build`: passed.
- Manual local verification: creating Files and Folders works through every Explorer entry point without a reload.

## Labels

- needs-triage
- bug
- explorer
- urgent
