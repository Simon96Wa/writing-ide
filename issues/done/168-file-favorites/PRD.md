# File Favorites

## Problem Statement

Writers who repeatedly return to a small set of documents must currently find each document in an open Directory or reopen it as a File Entry. The Explorer has no persistent, visible quick-access area for these documents, so returning to a frequently used file requires unnecessary navigation and the shortcut disappears with its containing Directory.

## Solution

The Explorer gains a Favorites section above Files. Writers can add an editable Markdown or text file to it by dropping the file onto that section, choosing the action from the file's context menu, or selecting its star icon. Every Favorite is displayed as a compact Favorite Tile. Selecting a tile adds or focuses that file in the Editor while keeping all current Explorer Entries, tabs, checked context, and chat state intact.

Favorites are independent of the Directory or File Entry that supplied them. They persist across reloads and remain usable after the source Directory is closed. A writer can remove a Favorite through its star icon or context-menu action. No manual ordering is provided: tiles appear in the order they were favorited. Deleting a favorited file in the Explorer also removes its Favorite; a file removed outside the app retains its tile and reports the normal access failure when opened.

## User Stories

1. As a writer, I want a Favorites section above Files in the Explorer, so that my most useful documents are visible before ordinary Explorer Entries.
2. As a writer, I want to drag an editable file onto Favorites, so that I can create a Favorite through the same direct interaction I use in the Explorer.
3. As a writer, I want a star icon beside every eligible Explorer file, so that I can favorite or unfavorite it without opening a menu.
4. As a writer, I want a context-menu action to favorite an eligible file, so that keyboard and pointer workflows both support the feature.
5. As a writer, I want the star and context-menu action to remove an existing Favorite, so that I can manage the list from the same places where I add to it.
6. As a writer, I want each Favorite represented by a compact tile, so that I can recognize and open a document quickly.
7. As a writer, I want selecting a Favorite Tile to open or focus its file in the Editor, so that I can resume writing immediately.
8. As a writer, I want opening a Favorite to preserve my existing Explorer Entries, tabs, selected context, and chat state, so that a shortcut never disrupts ongoing work.
9. As a writer, I want Favorites to remain after closing their source Directory or File Entry, so that shortcuts are not tied to a temporary Explorer view.
10. As a writer, I want Favorites to survive a reload when browser permission remains available, so that my quick access list persists between sessions.
11. As a writer, I want an unavailable externally moved or deleted favorite file to report a clear opening error, so that the app does not silently hide a shortcut.
12. As a writer, I want deleting a favorited file from the Explorer to remove its Favorite, so that the Favorites section does not retain a known-invalid tile.
13. As a writer, I want only editable Markdown and text files to be eligible, so that every Favorite Tile has one consistent editor-opening behavior.
14. As a writer, I want tiles to keep the order in which I favorited files, so that the list is predictable without a separate reordering feature.
15. As a writer, I do not want folders, Directories, PDFs, or other context-only files to be accepted as Favorites, so that Favorites remains a focused document-entry feature.

## Implementation Decisions

- Introduce **Favorite** and **Favorite Tile** as the canonical Explorer terms; Favorite Tiles live in the Favorites section above Files.
- Keep a Favorite distinct from an Explorer Entry. It owns a persistent reference to one eligible file and can open that file as, or focus it as, a File Entry on demand.
- Extend the browser file-access boundary and IndexedDB-backed handle storage to retain Favorite file handles independently from open Directory and File Entry handles. Permission restoration follows the existing file-handle behavior.
- Store only the minimal serializable Favorite metadata needed for display and stable creation order alongside its browser handle. No custom sort state or drag-reorder interaction is stored.
- Expose Favorite state and operations through the app-level Explorer workflow: add, remove, restore, open, and remove-on-file-deletion.
- Render the Favorites section, tile activation, eligible-file star control, and contextual add/remove actions in the Explorer. Folder rows, Directory entries, synthetic section rows, placeholders, PDFs, and other non-editable files expose none of these actions.
- Add a dedicated drop target for Favorites without changing the existing folder-only file-move rules. A valid drop adds exactly one eligible file and never moves the underlying filesystem object.
- Opening a Favorite uses the established duplicate-detection and editor-opening flow. If it is already open or represented by an open Directory, it focuses the existing document rather than creating competing state.
- Remove the Favorite transactionally when the app deletes its target file. Preserve a Favorite when an external change makes its handle unreadable, and surface the existing opening failure when its tile is activated.
- This is a local browser feature: it introduces no server, network, or synchronization dependency.

## Testing Decisions

- The primary seam is the observable App and Explorer workflow, with simulated filesystem handles and user interactions rather than component state or IndexedDB internals.
- Explorer integration tests cover the Favorites section position, compact tiles, star toggle, context-menu add/remove, valid file drop, and rejection of folders, Directory entries, PDFs, placeholders, and non-editable files.
- App workflow tests cover opening a tile into the Editor, focusing an existing document, and preserving the surrounding working set.
- File-access and persistence tests cover independent Favorite-handle restoration, opening a Favorite after its original Directory is closed, retained creation order, denied permission, and failures for externally unavailable files.
- Mutation workflow tests cover automatic Favorite removal when the app deletes the target file, while confirming that unrelated Favorites remain intact.
- Existing App, ExplorerPanel, browser-file-access, workspace-db, and file-tree tests are the prior art. Assertions must describe visible behavior and public persistence contracts rather than implementation details.

## Out of Scope

- Favoriting Directories, Folders, PDFs, or other context-only files.
- A recent-files list, pinned editor tabs, or any replacement of the existing active-file indicator.
- Manual tile reordering, drag-and-drop reordering, groups, labels, search, or user-configurable Favorite layouts.
- Restoring a Favorite automatically as an open Editor tab on startup.
- Filesystem synchronization between browser windows or resolving external moves and renames beyond the existing opening error.

## Further Notes

- A Favorite is intentionally a durable quick-access reference, not a second view of a file. Its independence from Explorer Entries is what enables it to survive closing its source Directory.
- The UI wording should use the canonical term “Favorites”; “quick-entry tile” is descriptive only and is not product vocabulary.
