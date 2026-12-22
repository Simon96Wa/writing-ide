# Remove Favorites when files are deleted

## Type

AFK

## What to build

When a writer deletes a favorited file through the Explorer, remove its Favorite and Favorite Tile as part of that completed deletion workflow. Do not remove a Favorite merely because an external filesystem change makes the file unavailable; activating that tile continues to report the existing opening error.

## Acceptance criteria

- [x] Deleting a favorited editable file through the Explorer removes that file and its Favorite Tile after the filesystem deletion succeeds.
- [x] Deleting a non-favorited file leaves all Favorites unchanged, and deleting one Favorite never removes unrelated Favorites.
- [x] A failed in-app deletion leaves the Favorite intact; an externally unavailable Favorite remains visible and reports an opening error when activated.
- [x] Automated App and Explorer workflow tests cover successful cleanup, failed deletion, unrelated Favorites, and external-unavailability behavior.

## Offline behavior

- [x] Locally usable parts work without network connectivity or a server.
- [x] Server-dependent actions use the central `connectivity/capabilities` boundary.
- [x] Offline mode triggers no silent requests and does not cache workspace or user data without explicit control.
- [x] Offline behavior is covered by local filesystem-mutation tests.

## Existing capabilities

- Inspected libraries and project abstractions: ExplorerPanel already routes file deletion through the app-level filesystem mutation workflow and reports failures without optimistic tree removal.
- Reusable APIs, components, or utilities: the Favorite lifecycle operations from Issue 168, existing file deletion workflow, and App/Explorer mutation tests.
- Custom logic is necessary because: current file deletion does not know about a separately persisted Favorite reference.

## Blocked by

- Issue 168 is implemented but still in review. This ticket is technically unblocked once its App workflow coverage is accepted; the current deletion flow does not update Favorites.

## Implementation notes (2026-08-26)

- After a successful Explorer filesystem deletion, `deleteExplorerNode` removes only Favorites whose IDs belong to the deleted file or folder subtree. It delegates persistence to the existing `WorkspaceFileAccess.removeFavorite` boundary before removing Favorite Tiles from App state.
- A failed filesystem deletion never reaches Favorite cleanup, so the persisted Favorite and its tile remain intact. Externally unavailable Favorites are intentionally unaffected because cleanup runs only from the completed in-app deletion workflow.
- Files changed: `app/src/App.tsx` and `app/src/__tests__/App.test.tsx`.
- Verification: `npm run test` passed (566 passed, 1 skipped, 9 todo); `npm run typecheck` passed.
- Blockers or next-iteration notes: none.

## Labels

- needs-triage
- enhancement
- explorer
