# Resolve Rewrite Targets from Attachment Snapshots

## Type

AFK

## What to build

Preserve Writingi's structured `/edit` suggestion behavior after transient chat context is replaced by message attachments. Resolve its editable target from an immutable active-Document or selected-text attachment on the relevant user message, while retaining the existing provider-neutral response-mode and output-schema contract. Regenerated or edited Branches must retain the source snapshot that produced their Suggestions.

## Acceptance criteria

- [x] A structured rewrite request with an active-Document attachment uses that attachment snapshot as its complete editable target, rather than reading the current active tab or a transient request context field.
- [x] A structured rewrite request with a selected-text attachment uses that selected-text snapshot as its editable target and preserves the established selection-only anchoring rule.
- [x] The request mapper retains non-target attachment sources as labeled model context without allowing them to become rewrite anchors.
- [x] Existing `/edit` normalization, output schema validation, provider-neutral request fields, structured response streaming, Suggestion matching, and stale-Suggestion behavior remain unchanged.
- [x] Editing or regenerating a user message preserves source attachments in its selected Branch, and restored Suggestions still identify their originating Document without workspace rereads.
- [x] Legacy transient active-file and selected-text target fields and tests are removed when no structured rewrite path consumes them.
- [x] Server request-contract, runtime, Suggestion-history, and App integration tests cover active-Document target selection, selected-text target selection, Branch regeneration, missing target error behavior, and regular-chat regression behavior.

## Offline behavior

- [x] Stored rewrite attachment provenance and existing Suggestions remain readable offline.
- [x] `connectivity/capabilities` continues to prevent a new structured request offline; no source snapshot is sent or recomputed remotely.
- [x] Tests cover unavailable assistant capability and retained Branch-local history.

## Existing capabilities

- Inspected libraries and project abstractions: app-owned response mode/output schema contract, slash-command normalization, existing suggestion target instruction builder, persisted suggestion context, selected-Branch message history, and core attachment snapshots from #273.
- Reusable APIs, components, or utilities: current structured-output server flow, Suggestion matcher/store/history, typed UI-message data parts, and IndexedDB Branch persistence.
- Custom logic is necessary because the target must be an immutable Writingi source snapshot; assistant-ui and the AI SDK cannot infer Writingi rewrite-anchor semantics from a generic attachment.

## Recommended LLM reasoning

- Model: gpt-6-sol
- Reasoning effort: xhigh

## Blocked by

- #273 - Establish Snapshotted Active-Document Chat Attachments
- #275 - Add Editor Selection Chat Attachments

## Labels

- needs-triage
- chat
- suggestions
- attachments
- server

## Implementation summary

- Added one attachment-owned rewrite-target resolver that inspects only the latest user message in the selected Branch, prefers an editor-selection snapshot over an active-Document snapshot, and excludes Explorer Documents and PDF Highlights from anchoring.
- Reused that resolver for prompt scoping, Suggestion sanitization, missing-target request validation, and restored Suggestion provenance. Transient active-file and selected-text request context can no longer become a structured `/edit` target.
- Kept non-target snapshots on the existing chronological model-message mapping, where they remain labeled context.
- Preserved source snapshots when editing a Branch, including when the edited message adds another Writingi attachment, with attachment-id deduplication.
- Removed the retired persisted Suggestion active-file metadata callback and per-request selected-text override. Bubble Rewrite keeps its established endpoint contract by adapting its ephemeral selection into the same internal selected-text snapshot boundary.

## Key decisions

- The latest user message is the relevant rewrite turn. Historical attachments remain conversation context but cannot silently become the new rewrite anchor.
- A selected-text attachment takes precedence over an active-Document attachment on the same user message, preserving selection-only anchoring.
- Missing rewrite provenance is a request-contract error returned before provider capability checks; structured generation never runs without a valid target snapshot.
- Suggestion history derives canonical Document identity from the persisted target attachment, so Branch restoration does not read the workspace or transient message metadata.

## Files changed

- `app/src/utils/chat-attachments.ts` and focused tests for target selection, precedence, context-only exclusion, and Document naming.
- `app/server/chat-server.ts` and server tests for snapshot-scoped instructions, sanitization, streaming, missing-target validation, and Bubble Rewrite compatibility.
- `app/src/assistant-ui/chat-runtime.tsx` and runtime tests for Branch snapshot inheritance, deduplication, request preparation, and retired transient fields.
- `app/src/suggestions/thread-history.ts`, Suggestion-store tests, and App persistence tests for attachment-owned restored provenance.
- `app/src/App.tsx` for removal of the obsolete persisted active-file callback and workspace fallback.

## Verification

- `npm.cmd --prefix app run test` - 52 files and 601 tests passed.
- `npm.cmd --prefix app run typecheck` - passed.
- `npm.cmd --prefix app run lint` - passed with 0 errors and the repository's configured 75-warning allowance.

## Blockers or next iteration

- None. Issue 278 can now remove the remaining transient context infrastructure used by ordinary chat presentation/request assembly.
