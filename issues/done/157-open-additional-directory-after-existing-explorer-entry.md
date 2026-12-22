# Open an additional Directory after an existing Explorer Entry

## Type

AFK

## What to build

Repair the additive Directory-opening flow so a writer can open another Directory after at least one Directory or File Entry is already open. A valid selected Directory must be added to the existing Explorer Entry collection instead of showing the generic `Could not read the selected Directory.` error. Preserve all existing Explorer Entries, editor tabs, selected chat context, and persisted handles throughout the successful operation.

## Acceptance criteria

- [ ] After opening a Directory, selecting a different readable Directory through **Open another directory** adds it to the Directories section without showing an error.
- [ ] After opening an individual File Entry, selecting a readable Directory through **Open directory** adds the Directory while retaining the File Entry.
- [ ] The newly selected Directory is recursively displayed and can be opened in the editor; existing Directories, File Entries, tabs, and selected chat context remain unchanged.
- [ ] Selecting an already-open Directory focuses its existing Explorer representation and does not create a duplicate or show a read error.
- [ ] `Could not read the selected Directory.` is shown only when the selected Directory genuinely cannot be scanned or read; picker cancellation and unsupported browser access retain their distinct existing behaviour and messages.
- [ ] Browser-level regression tests cover adding a second Directory after both an existing Directory and an existing File Entry.

## Offline behavior

- [ ] Adding a readable local Directory after existing Explorer Entries works without network connectivity or a server.
- [ ] This slice introduces no server request outside the existing `connectivity/capabilities` boundary.
- [ ] Offline mode triggers no silent requests and persists only the explicitly selected local Directory handles and serializable Explorer-Entry display state.
- [ ] Offline tests cover success after existing Directory and File Entries, picker cancellation, unavailable picker support, and a genuinely unreadable selected Directory.

## Existing capabilities

- Inspected libraries and project abstractions: `WorkspaceFileAccess`, `BrowserWorkspaceFileAccess`, the File System Access API picker, `App` Explorer-Entry state, `createExplorerTree`, and the App/browser-file-access regression-test harnesses.
- Reusable APIs, components, or utilities: `pickAdditionalWorkspace`, `findExistingDirectoryState`, `setWorkspaceFromHandle`, `buildDirectoryTree`, the `WorkspaceAccessAbortedError` and `WorkspaceAccessUnsupportedError` boundary errors, and Explorer Entry persistence.
- Custom logic is necessary because the current browser path reports the generic read failure when a further Directory is selected after an existing Explorer Entry; the failure must be diagnosed and repaired at the existing additive Directory-access boundary without weakening its distinct error handling.

## Blocked by

None - can start immediately.

## Labels

- needs-triage

## Completed

### Key decisions

- Invoke the additive Directory picker as a method of `WorkspaceFileAccess`, preserving the browser adapter instance required to scan and register the selected Directory.
- Keep the established additive Explorer state update, error mapping, and handle persistence paths unchanged.

### Files changed

- `app/src/App.tsx`
- `app/src/__tests__/App.test.tsx`
- `app/src/__tests__/browser-file-access.test.ts`

### Verification

- Focused App regression tests for an existing Directory and an existing File Entry — passed.
- Focused browser file-access tests — 32 passed.
- `npm.cmd run typecheck` — passed.

### Notes

- The full App test file still has unrelated failures around the in-progress legacy workspace-root migration in the existing dirty worktree; Issue 157's focused regressions pass.
