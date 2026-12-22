# Share Document state across Explorer views

## Type

AFK

## What to build

Make every visible representation of one canonical Document share its active-editor, Favorite, and checked-context state. A file may appear in one or more open Directories and as a File Entry, but its Directory rows, File Entry row, and Favorite Tile must all refer to the same Document without competing tabs or context entries.

## Acceptance criteria

- [x] Opening the same editable file through an open Directory, the file picker, a Favorite Tile, or an installed-PWA launch focuses one editor tab for its Document.
- [x] Adding or removing a Favorite from any eligible visible representation updates the star and contextual action in every other visible representation and retains exactly one Favorite Tile.
- [x] Marking one representation for chat context, activating it in the editor, or clearing it updates the shared Document state without creating duplicate context resources.
- [x] The same file exposed through two open Directories is treated as one Document while each Directory keeps its own displayed path and close behavior.
- [x] Closing one Directory or File Entry removes only that view; remaining views and the Document's Favorite, tab, and checked context remain available when they still have a valid representation.
- [x] Automated App and Explorer tests cover shared Favorite state, duplicate focus, active-state rendering, checked-context coalescing, and closing one of several views.

## Offline behavior

- [x] Locally usable parts work without network connectivity or a server.
- [x] Server-dependent actions use the central `connectivity/capabilities` boundary.
- [x] Offline mode triggers no silent requests and does not cache workspace or user data without explicit control.
- [x] Shared-view and close-one-view workflows are tested with local simulated filesystem handles.

## Existing capabilities

- Inspected libraries and project abstractions: `ExplorerPanel` renders separate Favorites, Files, and Directories sections; `App` owns open tabs, active state, and checked context; React Complex Tree renders each visible node.
- Reusable APIs, components, or utilities: canonical Document identity from Issue 178, `createExplorerTree`, duplicate-aware editor opening, checked-tree state derivation, Favorite tiles and star/context-menu controls.
- Custom logic is necessary because: Explorer rendering currently consumes view-specific node ids, so it cannot derive common row state from the same physical file across independently opened paths.

## Implementation notes

- Explorer checkbox, pin, and Favorite rendering now use `documentId` whenever a row represents a canonical Document. Folder state remains view-local while file context is canonical.
- Checked chat context is stored and derived by canonical Document id, preventing duplicate sources from independently opened paths.
- Closing a Directory or File Entry closes a tab and clears checked state only if no remaining Directory, File Entry, or Favorite represents that Document.
- Browser file access annotates every matching Directory row with the same handle-backed Document id, including PWA/file-picker launches and rebuilt trees.

## Files changed

- `app/src/App.tsx`
- `app/src/components/ExplorerPanel.tsx`
- `app/src/utils/explorer-checked-tree-state.ts`
- `app/src/utils/file-tree.ts`
- `app/src/utils/browser-file-access.ts`
- `app/src/__tests__/App.test.tsx`
- `app/src/__tests__/ExplorerPanel.test.tsx`
- `app/src/__tests__/browser-file-access.test.ts`

## Verification

- Focused App, ExplorerPanel, and browser file-access tests passed.
- `npm.cmd run typecheck` passed.
- `npm.cmd run test` passed: 37 test files, 612 tests passed, 1 skipped, and 9 todo.

## Follow-up validation

- Corrected shared-checkbox derivation so empty folders do not block selecting or clearing their parent folder's actual file descendants.
- Corrected Directory-row Favorite toggling to compare canonical Document identities, guaranteeing one tile per file and a reversible star toggle.

## Blocked by

- Issue 178 - Establish persistent handle-backed Document identities.
