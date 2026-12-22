# Save editor changes to disk

## Problem

Currently, changes to editor content are only stored in React state and lost when:
- Closing a tab
- Refreshing the page
- Closing the browser

## Solution

Implement save functionality using the File System Access API's `createWritable()` method.

## Acceptance criteria

- [x] User can save changes via Ctrl+S / Cmd+S
- [x] Changes are written back to the file handle
- [ ] Auto-save option (debounced, configurable)
- [x] Unsaved changes indicator in tab

## Technical approach

1. Add `handleSave` callback that uses `file.createWritable()` to write content
2. Add keyboard shortcut listener for Ctrl+S / Cmd+S
3. Add dirty/unsaved state tracking per tab
4. Consider debounced auto-save option

## Blocked by

- None

## Implementation notes

- Added `isDirty` field to `OpenTab` type to track unsaved changes
- Added `handleSaveTab` function that uses `file.createWritable()` to persist content
- Added keyboard shortcut listener for Ctrl+S / Cmd+S via `useEffect` hook
- Added `.tab-dirty` CSS class that shows an orange dot indicator for dirty tabs
- Auto-save not implemented - requires additional UI for configuration

## Files changed

- `app/src/App.tsx`: Added `isDirty` to OpenTab, `handleSaveTab` function, keyboard shortcut listener, and dirty indicator in tab UI
- `app/src/App.css`: Added `.tab-dirty` style for unsaved changes indicator
