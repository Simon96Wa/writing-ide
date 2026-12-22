## What to build

Allow true auto-open of the workspace folder after page reload using the File System Access API's persisted folder permission mechanism. Currently, only the workspace name is stored in localStorage, requiring user to manually reselect the folder after reload. Using `navigator.storage.persisted()` and the `FileSystemHandle` permission cache, we can automatically restore the tree without user interaction.

## Acceptance criteria

- [x] After a folder is selected, both its name AND a permission reference are persisted.
- [x] On reload, if permission was previously granted and still valid, the tree is automatically restored.
- [x] If permission is no longer available (revoked, browser restart, etc.), fallback to "Reselect folder" without errors.

## Technical approach

Use `window.showDirectoryPicker()` returns a `FileSystemDirectoryHandle`. This handle can be used to request persistent permission via `handle.queryPermission()`. The browser maintains a list of previously granted handles that can be restored without fresh user gesture if the user previously granted "persistent" permission.

Key APIs:
- `FileSystemDirectoryHandle.queryPermission({ mode: 'read' })`
- `FileSystemDirectoryHandle.requestPermission({ mode: 'read' })`
- Store handle's `name` and potentially use IndexedDB to store the handle itself or reference it

Note: The `FileSystemHandle` itself **cannot** be stored in localStorage (it's not serializable). Instead, we rely on the browser's built-in persisted permissions mechanism. After initial permission grant with `persist: true`, subsequent calls to `showDirectoryPicker()` with the same path may return the same handle without a new prompt.

The actual restore flow:
1. On app init, try calling `showDirectoryPicker()` with an existing handle (if we have one cached in memory from a previous session via IndexedDB)
2. Or try to "restore" a previously used folder by querying permission directly without showing picker
3. Fall back to showing picker if permission denied or no handle available

## Blocked by

- [issues/done/009-persist-workspace-root-selection.md](009-persist-workspace-root-selection.md)

## Notes

- The FileSystemAccess API is Chromium-only (Chrome, Edge). Firefox and Safari don't support it.
- Need to verify that IndexedDB can store FileSystemHandle references across sessions.
- Need to handle the case where the browser clears site data (permissions revoked).

## Done

- Created [workspace-db.ts](app/src/workspace-db.ts) with IndexedDB functions: `storeDirectoryHandle()` and `getStoredDirectoryHandle()`
- Added `queryPermission` and `requestPermission` to FileSystemDirectoryHandle type declaration in [file-system-access.d.ts](app/src/types/file-system-access.d.ts)
- On folder selection via `handlePickFolder`, store handle to IndexedDB via `storeDirectoryHandle()`
- Added `tryAutoRestore` useEffect on mount that:
  1. Loads stored workspace name from localStorage
  2. Retrieves stored handle from IndexedDB via `getStoredDirectoryHandle()`
  3. Calls `handle.queryPermission()` and `handle.requestPermission()` to get permission
  4. If granted, builds directory tree and restores state
  5. If denied, falls back to "Reselect folder" button
- Effect has cleanup function to prevent state updates on unmounted component
- Three tests added: stores handle test passes, auto-restores test passes, falls back test passes
