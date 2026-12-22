# Persist individual File Entries atomically

## Type

AFK - bitte höher priorisieren.

## What to build

Make opening an individual File Entry a durable local operation: the serializable Explorer Entry metadata and its browser File System Access handle must be persisted as one consistent outcome before the application treats the entry as restorable. A reload immediately after opening a Markdown or text file must restore that File Entry and its tab state when the browser grants permission. If durable handle storage fails, do not leave a misleading Local Storage entry that is discarded during the next restore; keep the current Explorer and editor state consistent and show the established actionable failure feedback.

## Acceptance criteria

- [ ] Opening an individual `.md` or `.txt` file does not mark it as persistently restorable until its associated `FileSystemFileHandle` has been stored successfully in IndexedDB.
- [ ] Reloading immediately after a successfully opened File Entry restores the File Entry through the normal plural Explorer-Entry restore path when read/write permission is granted.
- [ ] If IndexedDB cannot store the File Entry handle, no orphaned serializable File Entry metadata remains in Local Storage; the visible Explorer and editor state remain consistent with the reported result.
- [ ] Existing Directory Entry, Favorite, tab, checked-context, unsaved-change, and sample-workspace transitions retain their established behavior.
- [ ] Automated tests cover the open-to-reload persistence ordering and an IndexedDB write failure without relying on timing-sensitive browser behavior.

## Offline behavior

- [ ] Opening, persisting, and restoring individual File Entries works without network connectivity or a server.
- [ ] This change introduces no server-dependent action and uses no connectivity/capabilities request path.
- [ ] Offline mode triggers no silent requests and stores only the explicitly chosen local handle and its minimal serializable display state.
- [ ] Tests cover granted permission after reload and local IndexedDB persistence failure.

## Existing capabilities

- Inspected libraries and project abstractions: Browser File System Access, `BrowserWorkspaceFileAccess`, `WorkspaceFileAccess`, `workspace-db`, Local Storage layout helpers, `App` Explorer Entry composition, and the App/browser-file-access test harnesses.
- Reusable APIs, components, or utilities: `openFileHandle`, `restoreFileEntries`, `storeFileEntryHandles`, `saveFileEntries`, `addFileEntryToExplorer`, and the existing restore permission checks.
- Custom logic is necessary because `BrowserWorkspaceFileAccess.persistFileEntries()` currently starts the IndexedDB write without awaiting or surfacing its result, while `App` immediately records the corresponding display metadata in Local Storage. The existing APIs have no completion contract that can preserve those two persistence records as one outcome.

## Blocked by

None - can start immediately.

## Labels

- needs-triage

## Implementation record

Completed on 2026-08-26.

### Key decisions

- A newly opened File Entry now awaits its IndexedDB handle write before it returns a snapshot to `App`; this keeps the Local Storage display metadata and durable handle storage ordered as one outcome.
- On a handle-storage failure, the pending File Entry is removed from the in-memory handle map and the error is surfaced through the existing file-open failure feedback. The Explorer and editor are therefore unchanged, and no orphaned Local Storage metadata is written.
- Restore and removal persistence remain best-effort because their UI transitions are already established; their rejected background writes are handled explicitly.

### Files changed

- `app/src/utils/browser-file-access.ts`
- `app/src/__tests__/browser-file-access.test.ts`

### Validation

- `npm run test` — 567 passed, 1 skipped, 9 todo.
- `npm run typecheck` — passed.

### Notes

- No blockers.
