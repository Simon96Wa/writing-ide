# Multi-Entry Explorer

## Problem Statement

Writingi currently models one selected workspace root. Writers cannot keep several writing locations open together, add a single Markdown or text file without opening its parent path, or open a Markdown file directly with the installed app from the operating system. Closing an opened path must also never be confused with renaming or deleting data from the filesystem.

## Solution

The Explorer will model independently opened **Explorer Entries**. Individual editable files appear in a Files section; opened filesystem paths appear as **Directories** below them. A Directory is a displayed path that can be opened or closed only. Its contained **Folders** retain the existing create, rename, move, and delete behaviour.

Users can open files and Directories from the Explorer header, edit supported individual files, close Entries through their context menus, and use files from every Entry as chat context. An installed Chromium-based Writingi PWA can additionally receive a Markdown file from the operating system and add it as a File Entry.

## User Stories

1. As a writer, I want to open several Directories together, so that I can work across related writing locations without replacing my current Explorer.
2. As a writer, I want to open one Markdown file directly, so that I can edit a note without opening its parent Directory.
3. As a writer, I want to open one text file directly, so that I can use the same focused workflow for plain-text notes.
4. As a writer, I want Files and Directories in separate Explorer sections, so that I can distinguish individual documents from recursively displayed paths at a glance.
5. As a writer, I want File Entries to appear above Directories, so that directly opened documents remain easy to find.
6. As a writer, I want Entries in each section to be alphabetically ordered, so that the Explorer remains predictable without storing a cosmetic ordering preference.
7. As a writer, I want visible actions for opening a file and opening a Directory in the Explorer header, so that I can discover both workflows where their results appear.
8. As a writer, I want a Directory to represent only an opened path, so that closing it cannot rename or delete anything on disk.
9. As a writer, I want Folder operations inside a Directory to continue working as before, so that project-structure management is unchanged.
10. As a writer, I want to close a Directory through its context menu, so that I can remove it from the Explorer when it is no longer relevant.
11. As a writer, I want to close an individual File Entry through its context menu, so that I can remove a focused document from the Explorer.
12. As a writer, I want closing an Entry to close its editor tabs and remove its selected chat context, so that no tab or context reference remains without a source Entry.
13. As a writer with unsaved edits, I want a confirmation before an Entry is closed, so that I do not lose changes accidentally.
14. As a writer, I want individual Markdown and text files to save back to their original files, so that they are full writing documents rather than read-only previews.
15. As a writer, I want the existing save-error behaviour to remain in effect for individual files, so that permission problems are reported consistently.
16. As a writer, I want a file or Directory that is already represented by an open Directory to be focused rather than duplicated, so that one document cannot have competing editing state.
17. As a writer, I want an externally opened Markdown file to be added to an already running Writingi session, so that the current Explorer and open work remain intact.
18. As a writer using the installed desktop PWA, I want to choose Writingi as an operating-system handler for Markdown files, so that opening a `.md` file can launch Writingi and show it directly in the editor.
19. As a writer, I want all previously opened Entries to be restored when I return to Writingi, subject to browser permission, so that my working set survives a restart.
20. As a writer, I want files from every open Entry to be selectable as AI chat context, so that I can write using material from several locations.
21. As a first-time writer, I want the sample workspace to end when I open a real file or Directory, so that example content is never mixed with my data.
22. As a returning writer, I want the explicit onboarding workflow to remain available, so that ending the sample workspace does not remove help access.

## Implementation Decisions

- The established single-root workspace model becomes a collection of independent Explorer Entries with separate File Entry and Directory presentation sections.
- A Directory is an opened filesystem path, while a Folder is a mutable directory node inside a Directory. Directory-level actions are restricted to opening and closing; existing Folder mutations are unchanged.
- Each section derives alphabetical order from Entry names. Ordering is not persisted.
- Closing any Entry removes its associated editor tabs and selected chat-context files. Existing unsaved-change confirmation protects the operation.
- Entry identity is based on filesystem-handle equality where available. Opening a file or Directory already represented by another Directory focuses the existing representation instead of duplicating it.
- All editable individual files use the existing editor and save flow. The initial file-picker scope is `.md` and `.txt`; PDFs remain context-only and are not opened as individual editor files.
- Explorer state evolves from the single workspace-root and open-folder storage to a plural Entry state. Serializable Entry metadata and per-Directory expansion state are stored locally; filesystem handles remain in IndexedDB.
- Existing single-root persisted state is migrated once into one Directory Entry so existing users retain their workspace.
- All restorable Entries are restored on startup after needed browser permission checks. Entries without permission are not restored as active filesystem sources.
- The File System Access layer supports multiple Directory and file handles while preserving existing file mutations and chat-context reads across Entries.
- The installed PWA declares Markdown file handling and consumes operating-system launches through the browser launch queue. This is a progressive enhancement for supporting desktop Chromium browsers; unsupported browsers retain the standard app experience.
- Launching Writingi with a Markdown file adds or focuses its File Entry rather than replacing the running session.
- Real Entry opening exits the derived sample/onboarding workspace mode in accordance with Issue 147; explicit onboarding remains separate from persisted real Entry state.
- This feature follows [ADR 0010: The Explorer models independently opened paths and files as entries](../../../docs/adr/0010-multi-entry-explorer.md) and preserves the real-versus-sample workspace boundary in ADR 0005.

## Testing Decisions

- The primary test seam is the observable App workflow, using simulated filesystem handles and user interactions rather than testing internal handle maps or component state.
- App and Explorer integration tests cover opening multiple Directories and files, the two visible sections, alphabetical ordering, focus-on-duplicate behaviour, context-menu closing, tab cleanup, selected-context cleanup, and unsaved-change confirmation.
- Persistence tests cover serializable multi-Entry state, restoration after granted permission, migration from the former single-root state, and safe omission of Entries whose permissions are unavailable.
- File-access tests cover reading and writing individual editable File Entries as well as identity checks across file and Directory handles.
- PWA launch tests cover the supported launch-queue capability path, adding to an existing session, and the graceful no-op fallback when the browser lacks that capability.
- Chat-context tests cover checked files sourced from more than one Entry.
- Onboarding integration tests extend the Issue 147 behaviour: opening any real Entry exits sample mode without changing persisted panel layout, while explicit onboarding stays available.
- Existing App, Explorer, browser-file-access, file-tree, chat-context, and PWA/offline tests are the prior art; assertions must describe user-visible behaviour and persisted contracts rather than implementation details.

## Out of Scope

- Opening individual PDFs in an editor or a dedicated PDF viewer.
- Supporting operating-system file associations in browsers that do not implement installed-PWA file handling.
- Changing the existing create, rename, move, or delete behaviour of Folders inside a Directory.
- Persisting manual Entry ordering, drag-and-drop Entry reordering, or user-configurable Explorer sections.
- Opening a File Entry as a duplicate alternate view when it already exists under an open Directory.
- Changing the existing save-error user experience.
- Synchronizing concurrent changes between multiple browser windows or resolving external filesystem edit conflicts.

## Further Notes

- Browser file handles cannot be placed in Local Storage and must remain in IndexedDB; Local Storage contains only serializable Entry metadata and display state.
- Operating-system Markdown opening requires an installed PWA and user/browser/OS approval to choose Writingi as a handler. It is intentionally additive, not a universal default-association guarantee.
- The prior `workspace root` terminology is retired for the multi-Entry Explorer. The project glossary defines Explorer Entry, File Entry, Directory, Folder, and Close Explorer Entry.
