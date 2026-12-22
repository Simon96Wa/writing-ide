# Open individual Markdown and text files as File Entries

## Type

AFK

## What to build

Add a visible file-opening action that opens one `.md` or `.txt` file as an editable File Entry. Show File Entries alphabetically in the Files section above Directories, save them with the existing editor flow, and let their context menu close the Entry without deleting its source file. Persist and restore individual file handles, and focus an existing representation rather than creating duplicate document state.

## Acceptance criteria

- [x] The Explorer header offers a file-opening action that accepts `.md` and `.txt` files.
- [x] Opened files appear alphabetically in a Files section above Directories and open in the editor.
- [x] An individual File Entry uses the existing save flow to write to its source file and retains the established save-error behaviour.
- [x] The File Entry context menu closes the Entry, associated tabs, and selected context without deleting the source file.
- [x] Closing a File Entry with unsaved edits uses the existing confirmation protection.
- [x] Opening a file already represented directly or under an open Directory focuses its existing document instead of creating duplicate editor state.
- [x] Individual file handles and serializable Entry state are restored after granted permission.
- [x] PDFs are not offered as individual editor files.

## Offline behavior

- [x] Selecting, opening, editing, saving, closing, and restoring local File Entries work without network access or a server.
- [x] This slice introduces no server request outside the existing connectivity/capabilities boundary.
- [x] Offline mode triggers no silent request and stores only explicit local file handles and display state.
- [x] File-picker cancellation, unavailable handles, and write failures are tested offline.

## Existing capabilities

- Inspected libraries and project abstractions: the editor tab and save flow, supported/editable file-extension policy, browser file-access adapter, IndexedDB handle storage, Explorer header actions, and context-menu behaviour.
- Reusable APIs, components, or utilities: file read/write operations, existing unsaved-change protection and save errors, open-tab persistence, checked-tree state, and App/Explorer test harnesses.
- Custom logic is necessary because current browser access, persistence, and Explorer presentation only accept files discovered beneath one selected Directory.

## Blocked by

- [149 Open and close multiple Directories in the Explorer](149-open-and-close-multiple-directories.md)

## Labels

- needs-triage

## Completed

### Key decisions

- Model a File Entry as an explicit local file handle with a stable `file://` entry ID; use `isSameEntry` to focus a matching open File Entry or Directory file instead of duplicating editor state.
- Compose real Explorer state with a Files section above Directories while leaving the existing save, tab, checked-context, and unsaved-close flows authoritative.
- Persist only serializable File Entry display state in Local Storage and the associated browser handles in IndexedDB. Content remains solely behind the file-access boundary.

### Files changed

- `app/src/App.tsx`
- `app/src/components/ExplorerPanel.tsx`
- `app/src/utils/file-access.ts`
- `app/src/utils/browser-file-access.ts`
- `app/src/workspace-db.ts`
- `app/src/types/layout.ts`
- `app/src/types/file-system-access.d.ts`
- `app/src/__tests__/App.test.tsx`
- `app/src/__tests__/browser-file-access.test.ts`

### Verification

- `npm run test` — 497 passed, 1 skipped, 9 todo.
- `npm run typecheck` — passed.

### Notes

- File handles are read/write permission-gated on restoration; unavailable handles are omitted without caching file content.
