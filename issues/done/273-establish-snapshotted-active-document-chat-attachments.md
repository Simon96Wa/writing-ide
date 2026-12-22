# Establish Snapshotted Active-Document Chat Attachments

## Type

AFK

## What to build

Deliver the first complete Writingi attachment path: when a writer begins a new Thread, the active Document becomes one removable Composer attachment with its content frozen immediately. Sending persists that immutable snapshot with the user message, renders it as a read-only card in history, and supplies it again with later messages in the selected Branch.

Use assistant-ui's existing external Composer attachment and Attachment primitive interfaces for Composer behavior. Keep one in-memory, global pending-attachment manifest so a deliberate unsent attachment follows a Thread switch, but deliberately discard that manifest on browser reload. Add the provider-neutral UI-message data-part and server mapping required for attachment snapshots; do not add uploads, a second message store, or provider-specific file parts. The manifest owns only Writingi snapshot creation, source synchronization, and pre-descriptor errors: a successfully captured snapshot is passed to the Composer as an external `CreateAttachment`; it must not recreate the Composer attachment lifecycle.

## Acceptance criteria

- [x] Starting a new Thread creates one pending active-Document attachment from the active text Document or the existing permitted PDF text extraction; changing tabs afterwards does not change that pending snapshot.
- [x] The writer can remove the default pending attachment with an accessible Composer control without changing an Explorer checkbox.
- [x] The Composer uses the installed public assistant-ui external-source attachment, attachment-list, remove, submission, and in-transit semantics rather than a Writingi reimplementation; the sent user message presents the same source as a read-only card above its prompt. Snapshot-read errors exist only in the pending manifest before an external `CreateAttachment` can be produced; they do not introduce an upload adapter or a parallel attachment lifecycle.
- [x] A sent attachment has a typed Writingi source identity, display label, and complete immutable snapshot in an application-defined UI-message data part; attachment bodies do not enter metadata, localStorage, a second repository, or a server-side chat store.
- [x] The existing `toTimestampedCreateMessage` conversion seam is the sole client-side message conversion change: it converts the Composer's external attachment content into the typed Writingi UI-message data part while preserving the existing timestamp, Branch, and `withFormat` path. No second message mapper or persistence path is introduced.
- [x] The existing IndexedDB `withFormat` history path round-trips sent attachment data after reload and retains it in the selected message Branch.
- [x] The chat-server maps attachment data from every historical user message in chronological selected-Branch order adjacent to that message's prompt, so a follow-up has the original active-Document snapshot available without rereading the workspace.
- [x] The send control blocks an attachment total above 180,000 characters across selected-Branch history and the pending Composer attachment; the server independently rejects an over-budget request and no source is silently truncated.
- [x] A source that cannot provide required snapshot text is visibly errored and blocks sending until removed; a failure before message handoff retains the Composer attachment, while a user message already entered into history retains its snapshot after a normal generation stop.
- [x] Unsent attachments move with a Thread switch but are absent after browser reload; sent attachment history remains readable without connectivity.
- [x] Existing regular chat prompts without any attachment preserve their established response-mode, settings, streaming, cancellation, Branch, and error behavior.
- [x] Focused runtime, persistence, server-mapping, Chat-panel, and App integration coverage proves the observable path without testing assistant-ui or AI SDK internals.

## Offline behavior

- [x] Creating, removing, viewing, switching with, and discarding pending attachments is browser-local and makes no network request.
- [x] Sent attachment history remains visible through the existing IndexedDB Thread history while offline.
- [x] `connectivity/capabilities` remains the sole authority for whether a send is available; no attachment upload, queue, or remote cache is introduced.
- [x] Offline and server-unavailable tests prove that no attempted send claims success or discards pending sources before message handoff.

## Existing capabilities

- Inspected libraries and project abstractions: [assistant-ui's Attachment guide](https://www.assistant-ui.com/docs/guides/attachments), the installed public Composer/Attachment primitives and external `CreateAttachment` descriptors, `AssistantChatTransport`, `useAISDKRuntime`, the `toTimestampedCreateMessage` conversion seam, AI SDK UIMessage history, and the IndexedDB `withFormat` adapter.
- Reusable APIs, components, or utilities: assistant-ui's standard attachment lifecycle and removal controls, the existing Chat panel Composer and message rendering, global tooltip layer, controlled Thread selection/background runtime, client message timestamps, Branch persistence, PDF text extractor, and application send guard.
- Custom logic is necessary only for immutable Writingi workspace/evidence snapshots, their cross-source synchronization, pre-descriptor snapshot-read errors, and provider-neutral server text mapping. Before coding, verify every planned attachment call against the installed public `@assistant-ui/react` 0.15.17 types; do not copy the guide's generic upload, cloud, drag-and-drop, base64, or raw PDF-file paths and do not upgrade packages for this issue.

## Recommended LLM reasoning

- Model: gpt-6-sol
- Reasoning effort: xhigh

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- chat
- attachments
- persistence
- server

## Implementation summary

- Completed the active-Document tracer bullet end to end: new-Thread capture, pending Composer card, immutable message data, IndexedDB history, read-only transcript rendering, and chronological server mapping.
- Added strict client and server validation for the 180,000-character attachment budget, plus visible pre-descriptor read errors that retain the draft until removal or successful message handoff.
- Preserved attachment snapshots when an edited user message creates another Branch and made structured suggestion targeting prefer the latest immutable active-Document snapshot.
- Kept attachment drafts session-only and on the App-owned manifest; no upload adapter, localStorage draft, remote cache, second message repository, or PDF pipeline change was introduced.

## Key decisions

- assistant-ui owns ready attachment add/remove/send/restore behavior through public external `CreateAttachment`, `ComposerPrimitive.Attachments`, and `AttachmentPrimitive` APIs. Writingi owns only snapshot capture, manifest projection, pre-descriptor errors, typed data, budget rules, and provider-neutral server formatting.
- Active Documents no longer enter regular chat through the transient request-level active-file context. Explicit checked/selection/Highlight context remains on its existing seam for issue 274 to migrate without expanding this task.
- Sent snapshots use only `data-writingi-attachment` UI-message parts. Their bodies are preserved by `toTimestampedCreateMessage` and the existing `ai-sdk/v6` `withFormat` history path; metadata retains source identity only for suggestion targeting.
- The global pending manifest is React state above the Thread runtime, so it follows Thread selection and is naturally discarded on reload. It is cleared only after the snapshot appears in message history.

## Files changed

- `app/src/utils/chat-attachments.ts` and focused semantic tests.
- `app/src/App.tsx`, `app/src/components/ChatPanel.tsx`, and `app/src/styles/chat.css` for capture, projection, controls, blocking, and transcript cards.
- `app/src/assistant-ui/chat-runtime.tsx` and `app/src/assistant-ui/indexeddb-thread-adapter.test.ts` for conversion, Branch edits, and persistence coverage.
- `app/server/chat-request.ts` and `app/server/chat-server.ts` for historical mapping, budget rejection, and structured target resolution.
- Focused App, Chat panel, runtime, persistence, and server tests.

## Verification

- `npm --prefix app run test` - 52 files and 573 tests passed.
- `npm --prefix app run typecheck` - passed.
- `npm --prefix app run lint` - passed with 0 errors and the repository's configured 75-warning allowance.

## Blockers or next iteration

- None. Issue 274 can extend the typed attachment source union and the same manifest synchronization seam for Explorer-selected Documents.
