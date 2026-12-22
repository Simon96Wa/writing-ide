## What to build

Checked folders must never be included as chat resources. When the writer sends a chat message with selected resources, only individually checked files are sent to the assistant, including checked files located inside selected folders. Folder paths themselves must not be submitted as files or passed to document-text extraction.

This prevents chat errors such as `Could not extract text from this PDF` for folder entries (for example, `TEST_FOR_IDE/Neu/Neuer Ordner`) while retaining explicitly selected file context.

## Priority

Medium

## Type

Bug

## Acceptance criteria

- [x] A checked folder is not included in the chat request, its resource list, or any document-text-extraction input.
- [x] A checked file inside a checked folder is included in the chat request exactly once.
- [x] A file inside a checked folder that is not individually checked is not included in the chat request.
- [x] Nested checked folders are also excluded; only individually checked files beneath them are sent.
- [x] The chat no longer shows extraction errors caused by selected folder paths being treated as PDFs or other extractable documents.
- [x] Existing behaviour for explicitly checked files outside folders remains unchanged.
- [x] The checked-resource UI and folder-selection behaviour remain unchanged unless required to make the distinction between folders and files clear.
- [x] Automated tests cover a checked folder without checked files, checked and unchecked files within a checked folder, nested folders, duplicate prevention, and the resulting chat payload.

## Existing capabilities

- Reusable APIs, components, or utilities: existing checked-resource state, workspace document-tree metadata, and chat context/resource-payload construction.
- Custom logic is necessary where checked resources are transformed into chat attachments so entries are filtered by file type before extraction and submission.

## Blocked by

- None

## Labels

- needs-triage
- bug

## What was done

- Filtered checked resource IDs through the workspace file lookup before building the chat context, so directory IDs are excluded while selected files retain their existing context behaviour.
- Added context and App regression tests covering selected folders, nested files, the resulting chat payload, and the chat source indicator.

## Verification

- `npm.cmd test -- --run src/utils/chat-context.test.ts src/__tests__/App.test.tsx -t "excludes checked folders|excludes selected folders"`
- `npm.cmd run typecheck`
