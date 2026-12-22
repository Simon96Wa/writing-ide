# Retire Transient Chat Context Infrastructure

## Type

AFK

## What to build

After all Writingi attachment sources and structured rewrite targets use immutable message snapshots, remove the superseded transient chat-context implementation. Delete old request fields, context assembly/summaries, Composer context chips, retired active-file pin artifacts, obsolete persistence behavior, and tests/mocks that only exercise the old path. Preserve only reusable workspace/PDF extraction, canonical source identity, Explorer selection, and Suggestion utilities.

## Acceptance criteria

- [x] Normal chat, structured rewrite, Explorer Documents, editor selections, and PDF Highlights have no production dependency on the retired transient active-file, checked-file, selected-text, or prioritized-Highlight request context shape.
- [x] The client no longer performs send-time workspace context assembly for the retired path; all sent model sources originate from persisted immutable attachment parts.
- [x] The Chat panel no longer renders aggregate source/selection context chips or their count/tooltip plumbing; attachment cards are the sole source-provenance UI.
- [x] Obsolete active-file pin properties, state, CSS, helpers, exports, fixtures, mocks, and tests are removed without weakening active-row or Explorer selection coverage.
- [x] Obsolete chat request types, server formatters, client request merging, selection overrides, warning paths, persistence hooks, and test expectations are removed when they exist only for the retired context contract.
- [x] Useful PDF extraction, document identity, generic Explorer checked selection, settings, response-mode/schema, and Suggestion utilities remain in their existing ownership boundaries rather than being recreated or broadly refactored.
- [x] Search-based verification confirms no retired context surface remains in production code, and focused replacement tests cover every surviving user-visible attachment behavior.
- [x] Full test suite, typecheck, lint, and build pass with no new warnings.

## Offline behavior

- [x] Removing the old context path does not remove offline readability of sent attachment history or local workspace selection interaction.
- [x] No deleted fallback causes an offline server request, cache write, or loss of the central assistant-availability boundary.
- [x] Offline, reconnection, and server-unavailable replacement-path tests remain green.

## Existing capabilities

- Inspected libraries and project abstractions: the completed attachment paths from #273–#277, existing IndexedDB UI-message history, request settings/response contracts, PDF extractors, Explorer selection model, and Suggestion history.
- Reusable APIs, components, or utilities: only the surviving attachment contract and source-specific extraction/selection primitives; existing replacement integration suites provide the migration safety net.
- Custom logic is not expected. This is a deletion and convergence slice; any retained code must serve a documented surviving attachment, workspace, PDF, or Suggestion boundary.

## Recommended LLM reasoning

- Model: gpt-6-sol
- Reasoning effort: high

## Blocked by

- #274 - Synchronize Explorer Document Attachments
- #275 - Add Editor Selection Chat Attachments
- #276 - Synchronize PDF Highlight Chat Attachments
- #277 - Resolve Rewrite Targets from Attachment Snapshots

## Labels

- needs-triage
- chat
- cleanup
- attachments

## Implementation summary

- Deleted the transient chat-context assembler and its tests, then reduced the App request body to assistant settings while immutable attachment parts remain the only model-source path.
- Removed the request-level context contract, runtime metadata merge, server formatter, fake-response context summary, and Bubble Rewrite's redundant transient fields. Structured rewrite still adapts its ephemeral selection to the attachment-owned internal target boundary.
- Removed App-level editor/PDF selection mirroring and the callbacks/listeners that existed only to populate transient chat context.
- Removed aggregate Composer source/selection chips, tooltip/count plumbing, loading state, and related CSS. Pending and historic attachment cards remain the sole provenance presentation.
- Preserved Explorer checked selection and active-row behavior, document/PDF extraction used by attachment capture, response-mode/schema/settings, IndexedDB attachment history, and Suggestion utilities in their existing owners.

## Key decisions

- Kept the completed issues 273-277 attachment pipeline as the sole source boundary instead of adding a replacement context abstraction.
- Retained the Bubble Rewrite endpoint's independent ephemeral selection contract, but removed its conversion into the retired ChatRequest context shape because its internal selected-text attachment already owns rewrite targeting.
- Removed PDF/browser selection listeners only where they forwarded transient chat text; PDF.js annotation, Highlight selection, navigation, zoom, rotation, extraction, serialization, and save flows were unchanged.
- Replaced obsolete context-specific assertions with focused ordinary-chat, attachment-history, selection-attachment, PDF-Highlight, offline, and Explorer synchronization coverage.

## Files changed

- `app/src/App.tsx`, `app/src/components/ChatPanel.tsx`, and `app/src/styles/chat.css` for request/UI convergence.
- `app/src/assistant-ui/chat-runtime.tsx`, `app/server/chat-request.ts`, `app/server/chat-server.ts`, and `app/src/types/chat.ts` for retiring the client/server context contract.
- `app/src/components/EditorPanel.tsx` and `app/src/components/PdfViewerTab.tsx` for removing transient selection forwarding without changing source-owned interactions.
- Deleted `app/src/utils/chat-context.ts` and `app/src/utils/chat-context.test.ts`.
- Updated focused App, Chat panel, editor, PDF, runtime, and server tests and fixtures that exercised the retired surface.

## Verification

- `npm.cmd --prefix app run test` - 51 files and 583 tests passed.
- `npm.cmd --prefix app run typecheck` - passed.
- `npm.cmd --prefix app run lint` - passed with 0 errors and 73 existing warnings, below the configured 75-warning allowance.
- `npm.cmd --prefix app run build` - passed; the existing large-chunk advisory remains unchanged.
- Search verification found no retired context assembler, request type, formatter, metadata merge, aggregate chip, or selection-summary identifier in production or test code.

## Blockers or next iteration

- None.
