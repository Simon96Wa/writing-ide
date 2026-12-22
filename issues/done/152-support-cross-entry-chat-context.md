# Support chat context across Explorer Entries

## Type

AFK

## What to build

Allow writers to select files from every open Directory and File Entry as shared AI chat context. Removing an Entry must remove only its own selected files, while selections from remaining Entries stay available and no orphaned file references are sent to the chat.

## Acceptance criteria

- [x] A writer can select context files from more than one Directory and from individual File Entries in the same chat request.
- [x] Context assembly reads the selected source through the owning Explorer Entry and retains existing Markdown/text and PDF-context rules.
- [x] Closing an Entry removes only that Entry's selected context and leaves valid selections from other Entries unchanged.
- [x] Restored selected context contains only files that belong to restored, permitted Entries.
- [x] Chat context remains correct after opening, closing, and refreshing Entries.

## Offline behavior

- [x] Selecting and assembling context from local Explorer Entries works without network access.
- [x] Server-dependent chat submission continues to use the established connectivity/capabilities boundary.
- [x] Offline mode triggers no silent request and does not cache workspace content beyond established user-controlled local storage.
- [x] Offline context assembly, unavailable sources, and reconnection behaviour are covered by tests.

## Existing capabilities

- Inspected libraries and project abstractions: checked-tree selection state, chat-context assembly, active-tab metadata, PDF text extraction, and persisted checked-file state.
- Reusable APIs, components, or utilities: file-reading and binary-file-reading callbacks, selected-context cleanup, existing chat-context tests, and App integration tests.
- Custom logic is necessary because the current context reader assumes one active workspace file-access source.

## Blocked by

- [149 Open and close multiple Directories in the Explorer](149-open-and-close-multiple-directories.md)
- [151 Open individual Markdown and text files as File Entries](151-open-individual-file-entries.md)

## Labels

- needs-triage

## Completed

### Key decisions

- Keep checked context as a single ID set, because Explorer Entry ownership is encoded by the Directory root or `file://` File Entry ID and `BrowserWorkspaceFileAccess` routes each read to that owner.
- Preserve the existing Markdown/text and PDF extraction path in `assembleChatContext`; entry removal only removes IDs belonging to the closed Entry.

### Files changed

- `app/src/__tests__/App.test.tsx` — added a regression test covering checked context from two Directories plus a File Entry, then File Entry closure cleanup.

### Validation and notes

- Focused regression test passed with `npm run test -- --run src/__tests__/App.test.tsx -t "keeps checked context from other Explorer Entries"`.
- Full validation passed: `npm run test` (500 passed, 1 skipped) and `npm run typecheck`.
- No blockers.
