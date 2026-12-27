## Parent

- [PDF Source Citations in Chat PRD](PRD.md), especially stories 7, 11–14, 18 and 22.

## Type

AFK

## What to build

Extend PDF Source Citations end to end to follow-up questions and multiple complete PDF attachments in the selected Chat Thread Branch. Preserve provenance across conversation history, edited or regenerated branches, and reload; allow older PDF snapshots that have no page metadata to produce usable citations.

## Acceptance criteria

- [ ] A follow-up question can cite a complete PDF snapshot from an earlier user message in the selected Branch without reattaching it. A question with multiple eligible PDFs can cite each relevant snapshot, including multiple citations for one claim where appropriate.
- [ ] Validate every citation against its own attachment ID and exact snapshot actually supplied in that request. Attachments from another Branch or absent from the model context cannot become verified sources; preserve existing current and historical attachment handling and budget safeguards.
- [ ] Historical snapshots without page information remain valid citation sources without migration. Their previews include the Document name and verified excerpt, with no invented page; opening a source uses the existing PDF search even when no page-level fallback is available.
- [ ] Persist and restore answer text and validated citation data through the existing Thread/Branch history. Reopening or reloading a conversation preserves previews and source identity, and editing or regenerating a message retains correct provenance for the resulting Branch.
- [ ] Follow-up and multi-source answers retain streaming Markdown, validation, accessible citation previews, source navigation, copy and existing cancellation/error behavior from #315. Ordinary requests, excluded attachment kinds and structured editor Suggestions remain unaffected.
- [ ] Cover follow-up, two-PDF attribution, Branch isolation, reload, and older snapshots through existing Chat integration and persisted-history seams; add focused request-boundary checks only where needed. Remove obsolete code and coverage only where behavior is replaced.

## Offline behavior

- [ ] Previously saved answers, citation previews and locally available source navigation remain available offline without silent network requests or extra workspace-data caching.
- [ ] New Chat requests use the central connectivity/capabilities boundary; verify relevant offline, reconnection and server-unavailable behavior using existing seams.

## Work in progress

- The existing request and citation stream now identify complete PDF snapshots from user messages in the supplied Branch, label each snapshot with its source ID in model context, and validate citations against their respective snapshots. Duplicate IDs are excluded from verification because their provenance is ambiguous; optional historical page metadata remains optional. Existing attachment budget handling is unchanged.
- Added a server regression for a follow-up with two PDF snapshots and a source ID absent from the Branch, plus Chat runtime coverage of follow-up after restoration without reattachment, multi-PDF attribution, regeneration, switching replies, and editing an attached message into a new Branch. The edited Branch rejects a citation to the second PDF from the other Branch. Changed `app/server/chat-request.ts`, `app/server/chat-server.ts`, `app/server/chat-server.test.ts`, `app/src/components/fixtures/pdf-fixtures.test.ts`, and `app/src/assistant-ui/chat-runtime.background.integration.test.tsx`.
- **Not complete:** #315 documents an unresolved assistant-ui history persistence race, which also prevents guaranteeing this issue's persistence criterion. The installed SDK's history hook persists on a running-to-settled transition, and its public runtime adapter exposes no persistence flush. The AI SDK completion callback does not flush that history; a second writer would duplicate branch persistence. Reconnection behavior and the remaining acceptance criteria still need verification. Keep this issue in the backlog until those gaps are resolved.

## Existing capabilities

- Inspected libraries and project abstractions: assistant-ui Thread/Branch orchestration, AI SDK UI-message parts, existing IndexedDB message history and provider-neutral Chat request mapping; immutable attachment snapshots and the #315 citation path. ADR 0014 governs existing assistant-ui orchestration boundaries.
- Reusable APIs, components, or utilities: selected-Branch history, message persistence, existing attachment snapshot retrieval, source navigation and #315 citation validation and UI; reuse optional page metadata rather than migrating historical messages.
- Custom logic is necessary because source references must resolve against the exact eligible historical snapshots in the selected Branch, and the assistant/runtime does not know Writingi's snapshot provenance. Extend the existing citation and request boundaries without a second history store or PDF model.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

- [#315 Cite a PDF attachment in Chat](../../review/315-cite-a-pdf-attachment-in-chat.md)
- [#317 Reliably persist completed Chat turns](../../317-reliably-persist-completed-chat-turns.md)

## Labels

- needs-triage
- chat
- pdf
