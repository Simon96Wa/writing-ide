# Handle-backed Document Identity

## Problem Statement

Writingi currently identifies the same editable filesystem file differently depending on how it is shown: a Directory row uses a path-derived node id, while an individually opened File Entry uses a `file://` id. A Favorite can outlive its source Directory and reopen the same physical file through yet another view. These view-specific identities can create duplicate Favorite state, tabs, checked context, or migration logic even though the writer is working with one document.

Path changes make the model more fragile: after a file is renamed or moved, a path is no longer a durable document identity. The Explorer needs one identity for one browser file handle, while retaining the distinct visible roles of File Entry, Directory row, and Favorite Tile.

## Solution

Introduce **Document** as the canonical, handle-backed identity for one editable filesystem file. The browser file-access boundary resolves Documents through file-handle equality and exposes that identity to the application. File Entries, files shown inside Directories, Favorites, editor tabs, and checked context become views or references to a shared Document rather than owners of independent file ids.

The Document identity survives opening the file through another Explorer Entry, closing and reopening a Directory, renaming or moving the file, and restoration when browser permission is available. Existing persisted path-based and `file://`-based references are migrated without losing a writer's Favorites, tabs, or checked context.

## User Stories

1. As a writer, I want the same file opened through a Directory and as a File Entry to be treated as one Document, so that I never get competing editor state.
2. As a writer, I want a Favorite created from a Directory row to remain the same Favorite when it is reopened as a File Entry, so that its active star state is consistent.
3. As a writer, I want the same file exposed through multiple open Directories to have one Favorite state, so that adding or removing it is reflected in every visible row.
4. As a writer, I want one shared editor tab for all views of one Document, so that concurrent unsaved versions cannot be created accidentally.
5. As a writer, I want checked chat context to follow the Document rather than the Explorer row that exposed it, so that a duplicate view does not add duplicate context.
6. As a writer, I want the active-file indication to appear on every visible view of the active Document, so that the Explorer accurately reflects what I am editing.
7. As a writer, I want a File Entry reopened from a Favorite after its Directory is closed to retain the Favorite's identity, so that the star removes the existing Favorite rather than adding another tile.
8. As a writer, I want a file that is renamed in the app to keep its Favorites, tab, and checked context, so that file maintenance does not reset my working state.
9. As a writer, I want a file that is moved in the app to keep its Favorites, tab, and checked context, so that reorganizing a project does not create a second Document.
10. As a writer, I want a restored Document to reconnect its persisted views after browser permission is granted, so that a reload preserves my workspace consistently.
11. As a returning writer, I want existing File Entries, Favorites, tabs, and checked context to migrate automatically from legacy ids, so that I do not need to rebuild my workspace manually.
12. As a writer, I want a Document unavailable because of an external filesystem change to retain the established error behavior for its visible Favorite, so that a reference is not silently confused with another file.
13. As a writer, I want paths and entry names to remain visible in their appropriate Explorer views, so that shared identity does not hide where a file is currently shown.
14. As a writer using a browser without File System Access support, I want the existing unsupported-browser behavior to remain unchanged, so that the refactoring does not imply a new platform guarantee.
15. As a writer working offline, I want all local Document operations to remain local and free of network requests, so that identity handling does not compromise local control.

## Implementation Decisions

- **Document** is the canonical domain term for one editable filesystem file; it is distinct from an Explorer Entry, File Entry, Directory, Favorite, and Favorite Tile.
- File-handle equality is the authority for recognising the same Document. Paths and File Entry ids remain view or routing metadata and must not be used as the source of document identity.
- IndexedDB is the sole durable source for a restorable Document: its serializable Document metadata and associated browser file handle are written as one recoverable record behind `WorkspaceFileAccess`, in line with ADR 0001 and ADR 0012.
- Local Storage may retain derived UI state such as open tabs, active tab, and checked context, but it must not determine whether a Document or File Entry is restorable.
- `WorkspaceFileAccess` resolves every supported source—Directory scan, file picker, Favorite restoration, and PWA file launch—to the same Document when their handles represent the same file.
- The App keeps tabs, selected context, active-document state, and Favorite membership keyed by Document identity. Explorer rendering maps each currently visible row to that identity so all views show the same state.
- A rename or move updates a view's current path and visible label without changing its Document identity. Existing Directory mutation validation and capability rules remain in force.
- Startup restoration discovers Documents from their IndexedDB records, then migrates legacy path-derived, `file://`, and Local-Storage File Entry references by resolving their persisted handles. When several legacy references resolve to one Document, the result is coalesced without duplicate tabs, checked context, or Favorite Tiles.
- Migration is idempotent and preserves the current stored Favorite order. It must not require network access or cache file content outside the existing explicit local-storage rules.
- If a handle cannot be restored because permission is unavailable or the file no longer exists, the established view-specific error and cleanup policy remains authoritative; the migration must not associate it with a different Document.
- This decision follows ADR 0011 and evolves, rather than removes, the multi-Explorer-Entry model in ADR 0010.

## Testing Decisions

- The primary test seam is the observable App workflow with simulated browser file handles and user interactions.
- App workflow coverage verifies that Directory rows, File Entries, and Favorite Tiles resolving to one handle share one active tab, Favorite state, and checked-context membership.
- App workflows cover closing a source Directory, reopening through a Favorite, then toggling the star without creating a duplicate tile.
- App workflows cover rename and move of a represented Document, preserving its tab, Favorite state, and checked context while updating its visible path.
- Startup and restoration coverage verifies idempotent migration of legacy path and `file://` identities, retained Favorite creation order, and coalescing of duplicate legacy views.
- Browser file-access tests verify handle-equality resolution, atomic IndexedDB Document records, permission-denied restoration, unavailable-handle behavior, and migration rollback on storage failures.
- Existing App, ExplorerPanel, browser-file-access, workspace-db, and multi-entry Explorer tests are the prior art. Assertions must describe visible behavior and public persistence contracts rather than internal maps.

## Out of Scope

- Synchronising Document identities or file changes between browser profiles, devices, or multiple browser windows.
- Recovering an externally deleted or replaced file by guessing a matching path or filename.
- Adding document groups, aliases, user-configurable identifiers, or a global document search.
- Changing the eligibility policy for Favorites or enabling PDFs, Folders, or Directories as editable Documents.
- Changing the existing filesystem mutation permissions, folder-only move rules, or sample-workspace behavior except where identity propagation requires compatibility.
- Persisting document file content outside the existing local file-access and explicit persistence policies.

## Further Notes

- A Document identity is stable for the lifetime of the browser-recognised file handle; it is not an operating-system inode abstraction and does not promise cross-device identity.
- A Directory row and a File Entry may continue to present different paths and lifecycle actions even when they refer to the same Document.
- The refactoring replaces the need for ad hoc Favorite-specific id reconciliation with one identity rule shared by all Explorer workflows.
