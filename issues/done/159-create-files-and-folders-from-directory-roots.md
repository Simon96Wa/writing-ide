# Create files and folders from Directory roots

## Type

AFK

## What to build

Allow writers to create a File or Folder at an opened Directory root through its Explorer context menu. Keep Directory roots immutable as Explorer Entries: their menu must not offer Rename or Delete, and closing one must remain separate from filesystem deletion. Keep the Explorer header's creation controls visible in a writable workspace, but disable them whenever the active context cannot resolve to a Directory, including an individual File Entry.

## Acceptance criteria

- [x] Right-clicking an opened Directory root offers `New file`, `New folder`, and `Close directory`.
- [x] Creating at a Directory root reuses the existing placeholder, inline-rename, validation, persistence, and reveal flow.
- [x] Directory-root context menus do not offer `Rename` or `Delete`.
- [x] Header creation controls remain visible in writable workspaces and are enabled only when the active context resolves inside an opened Directory.
- [x] An active File Entry leaves the visible header creation controls disabled and cannot become a filesystem parent for a new File or Folder.
- [x] Explorer regressions cover root creation, root immutability, and disabled File-Entry header controls.

## Offline behavior

- [x] Directory-root creation continues to use the local File System Access workflow without a server or network request.
- [x] This slice introduces no request outside the existing workspace-access boundary.
- [x] File Entries never provide a synthetic filesystem parent while offline or online.
- [x] Focused Explorer tests cover the local UI behavior without a server.

## Existing capabilities

- Inspected libraries and project abstractions: React Complex Tree 2.6.1, `ExplorerPanel`, `ContextMenu`, the Explorer create flow, the multi-entry Explorer model, and Explorer test harnesses.
- Reusable APIs, components, or utilities: `resolveCreateTargetParentId`, `createPlaceholderItem`, `injectPlaceholderIntoTreeData`, `startCreateFlow`, `onCreateFile`, `onCreateFolder`, and `directoryIds` / `fileEntryIds` entry classification.
- Custom logic is necessary because the existing create-target resolver can identify a File Entry's synthetic Files collection, which is not a writable filesystem Directory. The Explorer therefore verifies that a target belongs to an opened Directory before enabling creation.

## Blocked by

None - completed.

## Labels

- needs-triage

## Completed

### Key decisions

- Treat an opened Directory as a filesystem boundary that may receive new children but cannot itself be renamed or deleted through Explorer actions.
- Keep creation controls discoverable in the header, using their disabled state to make an invalid File-Entry context explicit.
- Reuse the shared create flow instead of creating a Directory-root-specific path.

### Files changed

- `app/src/components/ExplorerPanel.tsx`
- `app/src/__tests__/ExplorerPanel.test.tsx`
- `CONTEXT.md`

### Verification

- `npm.cmd run test -- --run src/__tests__/ExplorerPanel.test.tsx -t "offers creation alongside close"` - passed.
- `npm.cmd run test -- --run src/__tests__/ExplorerPanel.test.tsx -t "offers creation alongside close|disables header creation controls"` - passed.
- `npm.cmd run typecheck` - passed.
- `npm.cmd run lint -- src/components/ExplorerPanel.tsx src/__tests__/ExplorerPanel.test.tsx` - passed.

### Notes

- The full Explorer test file still has five pre-existing failures caused by the concurrent, uncommitted Explorer-section work from Issue 158: those tests still expect file and Directory picker controls in the global header after that work moved them into section headers.
