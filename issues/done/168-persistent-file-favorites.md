# Persistent file Favorites with star controls

## Type

AFK

## What to build

Add the Favorites section above Files in the Explorer and let a writer toggle a Favorite for an editable Markdown or text file using its star control. A Favorite Tile opens or focuses its file in the Editor without resetting the current working set. Favorites persist independently of File Entries and Directories, retain their creation order, and restore when browser permission is available.

## Acceptance criteria

- [x] The Explorer shows Favorites above Files; every eligible file row exposes a star control, while folders, Directories, PDFs, placeholders, and other ineligible rows do not.
- [x] Toggling the star adds or removes a Favorite Tile; tiles stay in favorited order and selecting one opens or focuses the file without clearing existing entries, tabs, checked context, or chat state.
- [x] A Favorite remains after closing its source Directory or File Entry and after a reload with permission; an externally unavailable file reports an opening error instead of being silently removed.
- [x] Automated App, Explorer, file-access, and persistence tests cover the visible star-to-tile workflow, duplicate focus, eligibility, restoration, retained order, and unavailable handles.

## Offline behavior

- [x] Locally usable parts work without network connectivity or a server.
- [x] Server-dependent actions use the central `connectivity/capabilities` boundary.
- [x] Offline mode triggers no silent requests and does not cache workspace or user data without explicit control.
- [x] Offline, restoration, and unavailable-permission states are tested.

## Existing capabilities

- Inspected libraries and project abstractions: React Complex Tree renders the Explorer's Files and Directories sections; the app already opens or focuses File Entries through the browser file-access boundary.
- Reusable APIs, components, or utilities: the existing `openFileHandle` duplicate detection, File Entry opening flow, `workspace-db` IndexedDB handle storage, and App/Explorer integration test seams.
- Custom logic is necessary because: the current persisted File Entry handle collection is removed when a File Entry closes and has no independent Favorite lifecycle or Favorites section.

## Blocked by

None.

## Labels

- needs-triage
- enhancement
- explorer

## Implementation notes

- Favorites are a distinct persisted handle collection, so closing a File Entry does not remove its quick-access reference. The browser file-access boundary resolves a Favorite through the existing duplicate-aware file-opening path.
- The Explorer renders compact Favorite Tiles above its entry tree and presents star controls only for editable Markdown and text files. Tiles preserve insertion order and activation delegates to the App's non-destructive open-or-focus workflow.
- Files changed: `app/src/workspace-db.ts`, `app/src/utils/file-access.ts`, `app/src/utils/browser-file-access.ts`, `app/src/App.tsx`, `app/src/components/ExplorerPanel.tsx`, `app/src/styles/explorer.css`, `app/src/__tests__/browser-file-access.test.ts`, and `app/src/__tests__/ExplorerPanel.test.tsx`.
- Verification update (2026-08-25): `ExplorerPanel.test.tsx` passed (79 tests), `browser-file-access.test.ts` passed (34 tests), and `npm.cmd run typecheck` passed. The combined App/Explorer/browser test invocation did not complete within the local 30-second runner window; do not claim a full-suite pass.
- Review status: complete and ready for review.
- Completion update (2026-08-26): App coverage now verifies the star-to-tile add/open/remove workflow, duplicate tab focus without resetting the working set, and retained-order restoration with an unavailable-Favorite opening error. Startup restores independently persisted Favorites without disrupting the sample workspace when none exist.
- Files changed in this completion pass: `app/src/App.tsx` and `app/src/__tests__/App.test.tsx`.
- Final verification (2026-08-26): `npm.cmd run test` passed (551 passed, 1 skipped, 9 todo); `npm.cmd run typecheck` passed.
- Notes for later issues: context-menu actions, Favorites drop targeting, and deletion cleanup remain intentionally scoped to Issues 169–171.
