# Remove the `workspace-roots` Local Storage Bootstrap Hint

## Type

AFK

## What to build

Remove `ai-writing-ide:workspace-roots` as a persistence and startup signal. On launch, determine whether there are restorable Directory Explorer Entries by querying the IndexedDB-backed workspace file-access boundary, and show the sample workspace only after that query has completed with no restorable Explorer Entries. The IndexedDB workspace repository remains the sole authority for restoring Directories.

This issue deliberately does not retire the singular `ai-writing-ide:workspace-root` key: it is still the one-time migration path for pre-Directory-collection sessions.

## Acceptance criteria

- [x] `WORKSPACE_ROOTS_KEY` and its Local Storage load, save, and clear helpers are removed, and no application path reads or writes `ai-writing-ide:workspace-roots`.
- [x] Reloading with one or more restorable IndexedDB Directory records restores those Directories, their Explorer tree, and eligible persisted UI state without requiring a Local Storage workspace-roots hint.
- [x] A fresh installation, and an IndexedDB repository with no restorable Directories, File Entries, or Favorites, reaches the sample workspace only after the initial persistence check; it does not flash an incorrect sample workspace before restoring a real one.
- [x] The existing one-time migration from the singular legacy `ai-writing-ide:workspace-root` key continues to restore its Directory and clears that legacy key after a successful migration.
- [x] Closing, adding, refreshing, and mutating Directories no longer update Local Storage metadata solely to support future restoration.
- [x] Existing `ai-writing-ide:workspace-roots` data is ignored safely; no user-visible workspace state is derived from it.
- [x] App and browser-file-access tests cover fresh startup, IndexedDB-only Directory restoration, no-sample-workspace flash, legacy singular-key migration, and the absence of writes to the retired key.

## Offline behavior

- [x] IndexedDB-backed Directory restoration works without network connectivity or a server.
- [x] The initial persistence probe makes no server request and uses only the browser workspace file-access boundary.
- [x] An unavailable or malformed local persistence record leaves the application usable and falls back to the sample workspace only after the probe completes.
- [x] Offline startup and persistence-failure states are covered by tests.

## Existing capabilities

- Inspected libraries and project abstractions: `browserWorkspaceFileAccess.restoreWorkspaces()` already restores the persisted Directory collection from IndexedDB; the browser file-access layer is the persistence authority for Directory handles and trees.
- Reusable APIs, components, or utilities: `WorkspaceFileAccess.restoreWorkspaces`, `restoreFileEntries`, `restoreFavorites`, `restoreRealWorkspace`, and the existing App startup/restore tests.
- Custom logic is necessary because: App startup currently uses synchronous Local Storage metadata to decide whether to create the sample workspace before the asynchronous IndexedDB restore can run. It needs an explicit initial-persistence-check state instead.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: medium

## Blocked by

None - can start immediately

## Labels

- needs-triage

## Notes for review

- Removed the retired plural Local Storage key and every App write path that maintained it.
- Startup now begins in a loading real-workspace shell, restores through `WorkspaceFileAccess`, and only then falls back to the sample workspace or an empty real workspace.
- The singular `workspace-root` migration remains intact and is cleared only after a successful restore.
- Added App coverage for IndexedDB-only Directory restore with stale retired-key data and for a pending restore that must not show the sample workspace.
- Verification: `npm.cmd run typecheck` passed. Targeted App startup, migration, and persistence tests passed (4 tests).
