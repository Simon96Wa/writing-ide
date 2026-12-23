# Refresh Open Documents on Reopen

## Type

AFK

## What to build

When a writer explicitly opens an already open file from the Explorer, read the current local file and update its existing Document tab so external changes become visible. Apply the same behavior when reopening a file through Favorites or the file picker. Preserve the existing tab identity and opening semantics, and protect unsaved work and concurrent saves.

## Acceptance criteria

- [ ] Reopening an unchanged or externally modified text Document from an Explorer Directory or File Entry activates the existing tab and displays the current file content without opening a duplicate. Both preview and locked opening retain their existing pinning semantics.
- [ ] Reopening an already open PDF reads the current local file and updates the existing PDF reader through its established load boundary. It retains the existing tab rather than creating a second PDF model or save path.
- [ ] Reopening through Favorites and the file picker follows the same refresh and protection rules. Ordinary tab switches and unrelated navigation to an already open Document do not implicitly reload it.
- [ ] Unsaved text or PDF edits, scheduled auto-saves, and in-flight saves are never silently discarded or allowed to overwrite an externally changed file as a consequence of reopening. If a safe refresh cannot proceed, preserve the current content and give the writer a clear choice or explanation. Recheck the relevant state before applying an asynchronous read so edits, saves, closure, or a later open cannot be overwritten by a stale result.
- [ ] If the file cannot be read, preserve the open Document and report the failure. No unnecessary PDF reload occurs when the file has not changed; existing normal tab-switch behavior remains intact.
- [ ] Focused Writingi integration coverage demonstrates externally changed content becoming visible on reopening and protection against unsaved or concurrent changes, including the PDF boundary and a failed read. Remove any behavior or tests made obsolete by the change.

## Offline behavior

- [ ] Reopening and conflict handling use local file access and work without network connectivity.
- [ ] No upload or additional persistent copy of workspace content is introduced.

## Existing capabilities

- Inspected libraries and project abstractions: the browser File System Access API's `FileSystemFileHandle.getFile()` supplies a fresh local `File`; `WorkspaceFileAccess.readFile` and `readBinaryFile` already expose the application's file-read boundary. The installed Tiptap editor synchronizes changed `tab.content` through `setContent`, and `pdfjs-dist` 6.3.289 is already loaded and managed by `PdfViewerTab` when its `pdfFile` changes.
- Reusable APIs, components, or utilities: `handleOpenFile`, `addFileEntryToExplorer`, the existing Document identity resolution, tab state, save queues and unsaved-change interactions, and the PDF viewer's existing load and cleanup lifecycle. `refreshDocumentViews` refreshes the Explorer representation, not file contents.
- Custom logic is necessary to coordinate an explicit reopen with existing tabs and safely resolve races with Writingi's edits and saves; the file and editor APIs do not own that application behavior. Keep the change at existing public boundaries and avoid a parallel PDF state, render, or save flow.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Labels

- needs-triage
