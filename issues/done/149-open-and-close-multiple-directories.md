# Open and close multiple Directories in the Explorer

## Type

AFK

## What to build

Let writers add multiple filesystem paths as independent Directories without replacing already opened paths. Display them in the Directories section below File Entries, alphabetically by name, and restore them across app starts after browser permission checks. A Directory context menu closes only the Explorer representation and its related tabs and selected chat context; it never renames or deletes the underlying path. Existing Folders within every Directory retain their current mutations.

## Acceptance criteria

- [x] The Explorer header can add another Directory while one or more Directories are already open.
- [x] Open Directories render alphabetically in a Directories section and retain their recursively displayed Folders and files.
- [x] Opening a path already shown within an open Directory focuses and expands its existing Folder instead of adding a duplicate Directory.
- [x] Closing a Directory removes that Explorer Entry, its related tabs, and its selected context; it never mutates the underlying filesystem path.
- [x] Closing a Directory with unsaved edits uses the existing confirmation protection.
- [x] Existing Folder create, rename, move, and delete actions remain available inside every open Directory.
- [x] Multiple Directories, their handles, and per-Directory expansion state survive restart after granted permission.
- [x] Existing persisted single-workspace state is migrated to one Directory without losing the prior workspace.

## Offline behavior

- [x] Opening, closing, expanding, editing, and restoring local Directories work without a network connection or server.
- [x] This slice introduces no server request outside the existing connectivity/capabilities boundary.
- [x] Offline mode triggers no silent request and stores only the user's explicit local filesystem handles and display state.
- [x] Permission-denied and unavailable-handle restoration is covered without network access.

## Existing capabilities

- Inspected libraries and project abstractions: React Complex Tree, the workspace file-access contract, the browser File System Access adapter, IndexedDB workspace-handle storage, the Explorer context menu, and persisted open-tab/context state.
- Reusable APIs, components, or utilities: directory picker and restoration flows, directory-tree building, folder mutation callbacks, unsaved-change protection, checked-tree state, and existing App/Explorer integration-test harnesses.
- Custom logic is necessary because the current file-access and persistence contracts model exactly one workspace root rather than independently opened Directories.

## Blocked by

None - can start immediately.

## Labels

- needs-triage

## Completed

### Key decisions

- Model open Directories as an Explorer collection while keeping each Directory's existing file IDs and folder mutation contract intact.
- Keep the existing reselect-folder action for replacing a workspace; add a distinct header action for adding a Directory.
- Persist the handle collection in IndexedDB while retaining the legacy single-handle record for a safe one-Directory migration.
- Treat Close Directory as an Explorer-only operation: it removes related tabs and selected context after the existing unsaved-change confirmation, then drops only the stored handle reference.

### Files changed

- `app/src/App.tsx`
- `app/src/components/ExplorerPanel.tsx`
- `app/src/utils/file-access.ts`
- `app/src/utils/browser-file-access.ts`
- `app/src/workspace-db.ts`
- `app/src/types/layout.ts`
- `app/src/__tests__/App.test.tsx`
- `app/src/__tests__/browser-file-access.test.ts`

### Verification

- `npm run test` — 494 passed, 1 skipped, 9 todo.
- `npm run typecheck` — passed.

### Notes

- No blockers remain for this issue.
