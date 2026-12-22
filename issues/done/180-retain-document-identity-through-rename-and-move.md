# Retain Document identity through rename and move

## Type

AFK

## What to build

Preserve a Document's canonical identity when its file is renamed or moved through the Explorer. The visible Directory paths and names update to the new location, while any Favorite Tile, editor tab, active state, and checked context continue to refer to the same Document without duplicates or stale legacy references.

## Acceptance criteria

- [x] Renaming an editable represented file updates every visible path and filename for that Document while retaining its Favorite membership, tile order, open tab, active state, and checked context.
- [x] Moving an editable represented file within one Directory or between open Directories updates each affected view and retains that same shared Document state.
- [x] A Favorite Tile opened after a rename or move focuses the existing Document rather than creating a stale or second File Entry.
- [x] Directory and folder move validation, duplicate-name rejection, read-only restrictions, and unsaved-change protection retain their established behavior.
- [x] A failed rename or move leaves all Document references, visible paths, tabs, Favorites, and checked context unchanged.
- [x] Automated App, Explorer, and browser file-access tests cover rename, intra-Directory move, cross-Directory move, Favorite activation afterwards, and failed mutations.

## Offline behavior

- [x] Locally usable parts work without network connectivity or a server.
- [x] Server-dependent actions use the central `connectivity/capabilities` boundary.
- [x] Offline mode triggers no silent requests and does not cache workspace or user data without explicit control.
- [x] Successful and failed local rename/move workflows are tested without server dependencies.

## Existing capabilities

- Inspected libraries and project abstractions: the workspace file-access boundary performs rename/move mutations and rebuilds Directory trees; App already remaps legacy path-keyed tab and context state after mutations.
- Reusable APIs, components, or utilities: canonical Document identity and shared-view state from Issues 178 and 179, existing rename/move validation, workspace refresh, tab remapping, and mutation integration tests.
- Custom logic is necessary because: the current mutation workflow treats the path-derived node id as the file identity, so changing that id requires broad state rewrites instead of preserving a stable Document reference.

## Blocked by

- Issue 179 - Share Document state across Explorer views.

## Implementation notes

Completed 2026-08-29.

### Key decisions

- Browser rename and move are implemented as copy-and-delete operations, so a successful file mutation now replaces the persisted Document handle with the newly created target handle while retaining the canonical Document id, Favorite order, and File Entry membership.
- The Document record receives both source and target path references for restoration compatibility. Validation failures occur before this update, leaving the record and UI references unchanged.
- App rename and move handling now distinguishes canonical Document ids from legacy path ids. Canonical tabs, active state, checked context, and editor selection retain their id; legacy path references still use the established remapping behavior.
- Renaming a represented file updates the visible tab and Favorite Tile name without creating another editor tab. A subsequent Favorite activation focuses the existing tab.

### Files changed

- `app/src/utils/browser-file-access.ts`
- `app/src/App.tsx`
- `app/src/__tests__/browser-file-access.test.ts`
- `app/src/__tests__/App.test.tsx`

### Verification

- `npm.cmd run test` — passed: 37 files, 615 tests; 1 skipped, 9 todo.
- `npm.cmd run typecheck` — passed.
- Focused Browser file-access, App, and Explorer test suites passed during the TDD loops.

### Notes for next iteration

- No blockers. Folder mutation validation and the existing read-only/unsaved-change protections remain covered by their established tests.
