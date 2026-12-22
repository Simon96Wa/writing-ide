# Hide file extensions in Explorer

## Type

AFK

## What to build

Render every file label in the Explorer without its filename extension. This applies to individual File Entries and files nested in opened Directories, regardless of their extension: for example, show `notes` for `notes.md` and `source` for `source.pdf`.

Keep the complete original filename as the filesystem identity. File icons, opening, context selection, persistence, and renaming must continue to use the original name and extension. Renaming from the Explorer continues to preserve the original extension when the user provides only a basename. Folder labels are unchanged.

## Acceptance criteria

- [x] Individual File Entries show their basename without a filename extension.
- [x] Files at every depth inside an opened Directory show their basename without a filename extension.
- [x] The behavior applies consistently to Markdown, PDF, text, and other file extensions.
- [x] File icons, opening behavior, context selection, and filesystem operations continue to use the original complete filename.
- [x] Explorer renaming continues to preserve a file's original extension when a user enters only a basename.
- [x] Folder labels and synthetic Explorer items retain their existing labels.
- [x] Automated Explorer tests cover visible labels for File Entries and nested files, plus preserved extension-aware operations.

## Offline behavior

- [x] Locally usable parts work without network connectivity or a server.
- [x] The feature introduces no server dependency, background request, or workspace-data cache.
- [x] Automated tests verify the local display behavior.

## Existing capabilities

- Inspected libraries and project abstractions: React Complex Tree receives a title from `ExplorerPanel`; `getItemTitle` currently returns the original tree-node name.
- Reusable APIs, components, or utilities: `getFilenameWithoutExtension` already derives the display basename, while `getFileExtension` and `buildFilenameWithOriginalExtension` preserve extension-aware icons and renaming.
- Custom logic is necessary because: the Explorer's visible title is product-specific and currently uses the raw filesystem name.

## Blocked by

None - completed.

## Labels

- needs-triage
- enhancement
- explorer

## Implementation notes

- React Complex Tree titles now use `getFilenameBasename` only for file items; folder and synthetic labels retain their original names.
- Explorer tests cover Markdown File Entries plus PDF and nested text-file display labels, while asserting the original complete filename remains the interactive identity. Existing rename coverage confirms basename input preserves the original extension.
- Files changed: `app/src/components/ExplorerPanel.tsx`, `app/src/__tests__/ExplorerPanel.test.tsx`, and `app/src/setupTests.ts`.
- Verification: focused Explorer suite passed (74 tests); `npm run test` and serial retry were started but the runner did not return a suite completion result. `npm run typecheck` completed without diagnostics.

## Verification update (2026-08-25)

- The current Explorer still renders file basenames only while retaining complete filenames for icons, operations, and rename handling.
- `npm.cmd run test -- --run src/__tests__/ExplorerPanel.test.tsx` passed (79 tests).
- `npm.cmd run typecheck` passed.
