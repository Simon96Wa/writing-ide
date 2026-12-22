# Drag eligible files to Favorites

## Type

AFK

## What to build

Allow a writer to create a Favorite by dragging exactly one eligible file onto the Favorites section. The drop creates the same Favorite as the star control and never moves the underlying filesystem object or changes the established folder-only Explorer move behavior.

## Acceptance criteria

- [ ] Dropping one editable Markdown or text file onto Favorites creates its Favorite Tile and leaves the file at its original filesystem location.
- [ ] Drops of folders, Directory entries, PDFs, placeholders, multiple items, and already-favorited files are rejected without creating duplicates or moving files.
- [ ] Existing drag-and-drop moves onto folders retain their current validation and outcomes, including self, descendant, read-only, and duplicate-name rejections.
- [ ] Automated Explorer and App tests cover a successful Favorite drop, rejected source types, duplicate prevention, and unchanged folder-move behavior.

## Offline behavior

- [ ] Locally usable parts work without network connectivity or a server.
- [ ] Server-dependent actions use the central `connectivity/capabilities` boundary.
- [ ] Offline mode triggers no silent requests and does not cache workspace or user data without explicit control.
- [ ] Offline behavior is covered by local drag-and-drop integration tests.

## Existing capabilities

- Inspected libraries and project abstractions: React Complex Tree currently supplies folder-only drag-and-drop; ExplorerPanel maps drag targets through its move validation and drop handler.
- Reusable APIs, components, or utilities: existing eligibility checks, Favorite add operation from Issue 168, Explorer drag test setup, and the current folder-move validation flow.
- Custom logic is necessary because: the existing RCT drop target only models destination folders and would move the source; Favorites is a separate non-filesystem drop target.

## Blocked by

- Issue 168 is implemented but still in review. This ticket is technically unblocked once its App workflow coverage is accepted; Favorites are not a drag-and-drop target in the current codebase.

## Implementation status (2026-08-25)

Not started. Drag-and-drop still accepts only one item dropped onto a Folder and invokes the filesystem move flow; there is no Favorite-drop path or coverage.

## Labels

- needs-triage
- enhancement
- explorer
