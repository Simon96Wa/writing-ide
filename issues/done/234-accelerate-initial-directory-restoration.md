# Accelerate Initial Directory Restoration

## Type

AFK

## What to build

Reduce the time until a persisted real Explorer is restored by overlapping independent startup work and using bounded concurrency for independently opened Directories and their contained Folders. Preserve the complete, stably ordered Explorer tree and handle-backed Document identity; this is a faster local restoration, not a lazy-tree, cache, or background-refresh feature.

Use the browser File System Access API's asynchronous Directory iteration. Keep permission handling safe for automatic startup: query persisted-handle access, retain the existing unavailable-entry fallback, and do not rely on a permission prompt that requires user activation.

## Acceptance criteria

- [x] The initial real-workspace restore overlaps independent Directory, File Entry, Favorite, and persisted-Document loading work, while IndexedDB Document restoration remains single-flight and cannot race migration or overwrite records.
- [x] Multiple persisted Directories are scanned with a documented, bounded concurrency limit; one unavailable or permission-revoked Directory does not prevent other eligible Explorer Entries from restoring.
- [x] Independent child Folders are traversed with bounded concurrency rather than waiting for an entire sibling subtree before beginning the next one; no unbounded `Promise.all` over a user-selected tree is introduced.
- [x] The Explorer's result remains deterministic: Directories precede files, the existing name ordering is retained, all supported files remain discoverable, and duplicate views still resolve to one handle-backed Document.
- [x] Automatic restoration preserves the current safe permission behavior: it does not depend on `requestPermission()` succeeding without a user gesture, and denied, missing, or malformed persisted handles settle through the existing fallback rather than leaving a permanent loading state.
- [x] The #221 initial restoration presentation remains intact: panel chrome and loading placeholders persist until the accelerated restore has settled; no stale Sample Workspace or normal empty state flashes first.
- [x] Unit and App tests demonstrate work overlap and the concurrency ceiling for multiple Directories and sibling Folders, stable resulting tree order, IndexedDB single-flight behavior, and a failing/unavailable Directory alongside a restorable one.

## Offline behavior

- [x] Initial restoration remains entirely local, using IndexedDB and browser File System Access records without a server request.
- [x] This change creates no workspace-file cache outside the existing handle-backed Document persistence authority and does not add service-worker workspace caching.
- [x] Offline permission denial, deleted entries, and IndexedDB failures continue through the current safe fallback and leave other independently restorable Explorer Entries available.
- [x] The new concurrency paths are covered with local fake-handle tests; no network dependency is introduced.

## Existing capabilities

- Inspected libraries and project abstractions: the browser File System Access API's asynchronous `FileSystemDirectoryHandle.entries()` iterator; the [WHATWG File System Standard](https://fs.spec.whatwg.org/) notes that entries may change during an iteration, so the current explicit refresh remains the consistency boundary. The [FileSystemHandle permission documentation](https://developer.mozilla.org/en-US/docs/Web/API/FileSystemHandle/requestPermission) requires transient user activation for some `requestPermission()` calls.
- Reusable APIs, components, or utilities: `WorkspaceFileAccess`, `BrowserWorkspaceFileAccess.restoreWorkspaces`, `buildDirectoryTree`, `restoreDocuments`, `restoreRealWorkspace`, `ExplorerPanel`, and the existing #221 initial-restoration state.
- Custom logic is necessary because `restoreWorkspaces` currently scans persisted Directories sequentially, `buildDirectoryTree` awaits each child subtree in sequence, and `restoreRealWorkspace` serializes independent Directory, File Entry, and Favorite restoration.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Implementation notes

- The initial App restore now starts Directory, File Entry, and Favorite restoration together. The existing initial-restoration pending state remains active until all three settle.
- `DIRECTORY_SCAN_CONCURRENCY` is documented as `4`. It limits persisted Directory scans and independent sibling Folder scans without an unbounded per-tree `Promise.all`; result slots and the existing sort retain deterministic Explorer order.
- Persisted Directory and Document access now only queries permission during automatic restoration. Denied, malformed, deleted, and unavailable entries skip through the established fallback without a startup permission prompt.
- IndexedDB Document loading is single-flight, including legacy migration, so concurrent Directory, File Entry, and Favorite restoration shares one durable snapshot.

## Files changed

- `app/src/App.tsx`
- `app/src/utils/file-tree.ts`
- `app/src/utils/browser-file-access.ts`
- `app/src/__tests__/App.test.tsx`
- `app/src/__tests__/browser-file-access.test.ts`

## Verification

- `npm.cmd run typecheck`
- `npm.cmd run test`

## Blockers or notes for next iteration

- None.
