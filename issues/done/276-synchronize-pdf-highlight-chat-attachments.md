# Synchronize PDF Highlight Chat Attachments

## Type

AFK

## What to build

Make an existing Highlight Context Selection an individual immutable chat attachment. The existing PDF Highlight List checkbox adds a pending attachment carrying the saved Highlight text, PDF Document identity, and physical page; the Composer remove control clears the exact Highlight checkbox. Keep this entirely on top of the existing PDF.js document layer.

## Acceptance criteria

- [x] Selecting a saved Highlight with extractable text creates exactly one pending PDF-Highlight attachment with its Document name, physical page, Highlight identity, and frozen complete text.
- [x] Removing that pending attachment clears exactly the same Highlight Context Selection; clearing the checkbox removes exactly the same attachment.
- [x] A Highlight without extractable text remains navigable in the Highlight List but cannot create a sendable attachment and provides an understandable unavailable state.
- [x] Composer and historic-message cards provide a compact PDF/page preview while hover, keyboard focus, and accessible description provide the complete Highlight text.
- [x] Sent Highlight attachments persist and are supplied to later selected-Branch requests without rereading rendered PDF DOM or requiring the originating PDF tab to stay open.
- [x] Selecting/removing a Highlight attachment never creates, edits, saves, dirties, serializes, or otherwise changes a PDF Annotation or PDF Document.
- [x] Existing PDF Highlight List navigation, reading order, page labels, annotation actions, and per-session selection behavior remain intact except for the new attachment synchronization.
- [x] Focused PdfViewerTab, Chat-panel, runtime/persistence, and App integration tests cover bidirectional synchronization, unavailable text, historic rendering, and no-PDF-mutation regression behavior.

## Offline behavior

- [x] Highlight selection, attachment creation from already extracted saved Highlight text, and removal are local.
- [x] Sent attachment history stays readable from IndexedDB without PDF reload or assistant connectivity.
- [x] Offline assistant capability blocks sending without clearing Highlight selection or pending attachment state.
- [x] Tests cover offline chat availability and a closed/inaccessible originating PDF after a Highlight has been sent.

## Existing capabilities

- Inspected libraries and project abstractions: PDF Highlight List, session-only Highlight Context Selection, saved Highlight extraction/indexing, PDF text extraction, page navigation, and the core attachment path from #273.
- Reusable APIs, components, or utilities: selected Highlight IDs, saved Highlight records with physical page/text, the global tooltip layer, Composer cards, and existing PDF viewer integration tests.
- Custom logic is necessary only because a generic file attachment cannot represent a native PDF Highlight's immutable page-level evidence or synchronize it to the Highlight Context Selection. assistant-ui owns the attachment lifecycle; PDF.js remains the sole PDF document layer under ADR 0013.

## Recommended LLM reasoning

- Model: gpt-6-sol
- Reasoning effort: xhigh

## Blocked by

- #273 - Establish Snapshotted Active-Document Chat Attachments

## Labels

- needs-triage
- pdf
- chat
- attachments

## Implementation summary

- Extended the immutable Writingi attachment source union with a PDF-Highlight source carrying canonical Document identity, native Highlight identity, physical page, and complete saved text.
- Synchronized the existing session-only Highlight Context Selection with the global pending attachment manifest in both directions, including exact handoff clearing and pending cleanup when a PDF tab closes.
- Replaced the transient prioritized-Highlight request contribution with the persisted attachment path, and formatted historical Highlight snapshots with PDF/page provenance for later selected-Branch requests.
- Added compact PDF/page cards with full-text tooltip, keyboard focus, accessible description, and read-only historic rendering.
- Kept extraction, navigation, annotation editing, serialization, dirty state, and saving on the existing PDF.js boundaries; Highlight attachment selection changes only App-owned session state.

## Key decisions

- The saved Highlight index already owns complete extracted text and physical-page identity, so attachment creation snapshots that index synchronously instead of reading rendered PDF DOM or reopening the PDF.
- assistant-ui continues to own ready attachment add/remove/send behavior. Writingi owns only source identity, immutable snapshot creation, session-selection synchronization, and source-specific presentation.
- A textless saved Highlight remains a disabled, navigable list entry with an accessible unavailable description; no errored or partial attachment is created for it.
- The old 30,000-character prioritized-context warning and request contribution were removed for this source because Highlight attachments preserve complete text and use the established 180,000-character attachment budget.
- Sent Highlight snapshots stay exclusively in typed UI-message data parts and the existing IndexedDB `withFormat` history path; no PDF, DOM, localStorage, or second message-store reread is used.

## Files changed

- `app/src/utils/chat-attachments.ts` and focused semantic tests for the PDF-Highlight source and immutable snapshot.
- `app/src/App.tsx` and App integration tests for bidirectional selection synchronization, send handoff, tab-close behavior, frozen text, and no dirty/save effects.
- `app/src/components/PdfViewerTab.tsx` and focused tests for unavailable-text accessibility, complete-text behavior, and no PDF mutation.
- `app/src/components/ChatPanel.tsx`, `app/src/styles/chat.css`, and Chat-panel tests for pending and historic PDF/page cards, focus, tooltip, offline readability, and removal.
- `app/src/assistant-ui/chat-runtime.test.ts` and `app/src/assistant-ui/indexeddb-thread-adapter.test.ts` for source-preserving conversion and offline persistence.
- `app/server/chat-request.ts` and its focused tests for chronological later-request mapping with physical-page provenance.

## Verification

- `npm.cmd --prefix app run test` - 52 files and 595 tests passed.
- `npm.cmd --prefix app run typecheck` - passed.
- `npm.cmd --prefix app run lint` - passed with 0 errors and the repository's configured 75-warning allowance.
- Focused owner suites - 7 files and 182 tests passed.

## Blockers or next iteration

- Implementation is complete with no product blocker. The working tree also contains pre-existing issue 275 edits in shared attachment/App/Chat/runtime test files. To preserve those unrelated changes, issue 276 was not staged or committed from this run; the overlapping changes require a coordinated commit handoff.
