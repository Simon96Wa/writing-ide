# Persist open tabs and checked files across reloads

## Problem

Currently, the open tabs (which files are open in the editor) and the checked files (selected in the explorer for context) are lost on page reload. Users must re-open files and re-check files they want to include in context.

## Solution

Persist the open tabs and checked files to localStorage, and restore them on app mount.

## Acceptance criteria

- [x] Open tabs (file handles) are persisted to localStorage
- [x] Checked files (file IDs) are persisted to localStorage
- [x] On reload, tabs are restored with their file content loaded from the handle
- [x] On reload, checked files are restored and shown in the UI
- [x] If a handle is no longer accessible (permission revoked), the tab/file is skipped gracefully

## Technical approach

1. Add functions `saveOpenTabs()` and `loadOpenTabs()` that serialize/deserialize the tabs to localStorage
2. Add functions `saveCheckedFiles()` and `loadCheckedFiles()` for the checked set
3. In `handlePickFolder` (or when state changes), save tabs and checked files to localStorage
4. On app mount, restore tabs and checked files if handles are still accessible

## Done

- Added `OPEN_TABS_KEY` and `CHECKED_FILES_KEY` constants in `types/layout.ts`
- Added `saveOpenTabs`, `loadOpenTabs`, `saveCheckedFiles`, `loadCheckedFiles` functions in `types/layout.ts`
- Added `ACTIVE_TAB_KEY`, `saveActiveTab`, `loadActiveTab` for active tab persistence
- Added `StoredTab` type for serialization (id, name only - handles stored separately in IndexedDB)
- State initialized directly from localStorage: `useState(() => loadOpenTabs())`, `useState(() => loadActiveTab())`, `useState(() => new Set(loadCheckedFiles()))`
- Auto-save on state change via `useEffect` hooks (for cross-session persistence)
- Auto-save on `beforeunload` event (immediate save before page unload)
- Auto-restore tabs and checked files in the existing `tryAutoRestore` effect (restores full tab objects with handles from tree)
- Tab restoration uses `collectFileHandles` from file-tree to match stored IDs to current tree handles
- Checked files restoration uses `collectFileLookup` to validate IDs against current tree
- Active tab restoration: tries to restore the previously active tab, falls back to first tab if not found
- Fixed: `loadActiveTab` returns stored value correctly (empty string is falsy in JS)
- Tests added for: tab persistence across reloads, checked files persistence, skipping inaccessible tabs, active tab restoration

## Blocked by

- None