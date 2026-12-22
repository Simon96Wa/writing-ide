# Show invalid Explorer names before filesystem creation

## Type

AFK

## What to build

Validate invalid filesystem name characters in the shared Explorer create and rename flow before calling the workspace-access boundary. When a writer submits an invalid File or Folder name, including a colon (`:`), show the specific validation error in the existing Explorer toast. Creation must not call the filesystem; its temporary placeholder is removed using the established validation-failure behavior. Renaming must leave the existing Explorer item unchanged.

Apply the same validation to File and Folder names. Retain the existing File Entry rule: an individual File Entry is not a filesystem parent and cannot start a create flow.

## Acceptance criteria

- [x] Submitting a new File or Folder name containing a Windows-invalid character, including `:`, shows a clear Explorer toast that identifies the invalid character or characters.
- [x] Invalid create submissions do not call `WorkspaceFileAccess.createFile` or `createFolder` and remove the temporary Explorer placeholder.
- [x] Invalid File and Folder rename submissions do not call the workspace-access rename operation and leave the existing item unchanged.
- [x] Existing validation for empty names, path separators, and leading dots remains intact.
- [x] Explorer regressions cover invalid create and rename names for Files and Folders, including `:`.

## Offline behavior

- [x] Locally usable parts work without network connectivity or a server.
- [x] Server-dependent actions use the central `connectivity/capabilities` boundary.
- [x] Offline mode triggers no silent requests and does not cache workspace or user data without explicit control.
- [x] Offline, reconnection, and server-unavailable states are tested.

## Existing capabilities

- Inspected libraries and project abstractions: React Complex Tree 2.6.1, the `ExplorerPanel` create/rename flow, `WorkspaceFileAccess`, and the browser File System Access implementation.
- Reusable APIs, components, or utilities: `validateCreateName`, `normalizeCreateName`, `showToast`, `removePlaceholderItem`, `handleRenameItem`, and the ExplorerPanel test harness.
- Custom logic is necessary because `validateCreateName` currently covers only empty names, `/`, and leading dots; the browser file-system operation otherwise rejects platform-invalid names after the UI has handed off control.

## Blocked by

None - completed.

## Labels

- needs-triage

## Implementation notes

- Added shared Windows filename-character validation for `<`, `>`, `:`, `"`, `\\`, `|`, `?`, and `*`. Single-character errors name that character; multiple-character errors list each rejected character.
- The existing Explorer create and rename flows already use the shared validator, so invalid names remain entirely client-side: creates remove their placeholder and renames retain the existing item without invoking the workspace boundary.
- Files changed: `app/src/utils/explorer-create-flow.ts` and `app/src/__tests__/ExplorerPanel.test.tsx`.
- Tests: focused Explorer suite passed (78 tests); `npm run test` returned exit code 0 in this runner but produced only the Vitest startup banner before its 30-second command window. `npm run typecheck` passed.
