# Defer PWA File Launches Until Workspace Restoration

## Type

AFK

## What to build

Keep File Entries launched from the installed Writingi PWA until the initial local Workspace restoration has completed, then open them through the existing handle-backed File Entry flow. This prevents a cold-start restore or the sample Workspace fallback from replacing a file that was opened from the desktop.

## Acceptance criteria

- [x] A file launched while initial Workspace restoration is pending is not opened until that restoration finishes.
- [x] Once restoration completes, every queued launch opens in arrival order as the existing locked File Entry tab behavior.
- [x] Restored Directories, File Entries, Favorites, and tabs remain available when a desktop launch follows a cold start.
- [x] A startup with no restorable entries can still leave the sample Workspace and open the launched file through the normal File Entry path.
- [x] A focused regression test controls a delayed restoration and proves that multiple queued launches do not race it.

## Offline behavior

- [x] File launches and Workspace restoration continue using only local browser file handles and IndexedDB.
- [x] The change makes no network request and creates no additional workspace cache or persistence path.

## Existing capabilities

- Inspected libraries and project abstractions: Chromium's installed-PWA launch queue, the App-owned initial Workspace restoration barrier, `WorkspaceFileAccess.openFileHandle`, and the existing File Entry/tab lifecycle.
- Reusable APIs, components, or utilities: `PwaFileLaunchQueue`, `addFileEntryToExplorer`, `didFinishInitialWorkspaceRestore`, and the existing serialized PWA launch promise.
- Custom logic is necessary because the independent startup restoration and launch queue currently race to set the same Explorer and tab state.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: medium

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- pwa
- workspace
- bugfix

## Implementation summary

- Queued PWA file handles in `App` until the existing initial Workspace restoration has finished, then passed each handle through the unchanged serialized `handlePwaFileLaunch` path.
- Kept post-start file launches immediate and retained the existing handle-backed Document identity, Explorer Entry, locked-tab, and PDF loading paths.
- Added a controlled cold-start regression that queues two Markdown launches while restoration is pending, then proves their order and the restored Directory survive completion.

## Files changed

- `app/src/App.tsx`
- `app/src/__tests__/App.test.tsx`

## Verification

- `npm.cmd --prefix app test -- --run src/__tests__/App.test.tsx` — 19 tests passed.
- `npm.cmd --prefix app run typecheck` — passed.
- `npm.cmd --prefix app run lint` — passed.
