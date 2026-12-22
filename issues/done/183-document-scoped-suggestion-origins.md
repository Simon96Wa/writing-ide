# Keep open suggestions by Document and Suggestion Origin

## Type

AFK

## What to build

Make the suggestion-review Module retain open suggestions by canonical Document and Suggestion Origin. A Suggestion Origin is either a persisted chat thread or an ephemeral Bubble Rewrite Request. Chat and Bubble Rewrite Request suggestions may coexist for one Document; Accept all and Reject all act on every open suggestion of that Document.

## Acceptance criteria

- [x] Parallel Bubble Rewrite Requests for different Documents retain and render only the suggestions belonging to their own Document.
- [x] Chat and Bubble Rewrite Request suggestions can coexist for one Document without either origin replacing the other.
- [x] Accept all and Reject all for a Document apply to every open suggestion currently belonging to that Document, while single-suggestion review continues to use the Active Suggestion.
- [x] Switching chat threads discards only the chat-origin suggestions associated with the thread being left; Bubble Rewrite Request suggestions remain available for their Document.
- [x] A new chat suggestion request replaces only earlier chat-origin suggestions for the same thread and Document; it does not discard Bubble Rewrite Request suggestions or suggestions in another Document.
- [x] Closing the last editor tab for a Document aborts its running Bubble Rewrite Requests and discards its open Bubble Rewrite Request suggestions. Bubble Rewrite Request suggestions remain volatile across reload.
- [x] Automated store and App/editor workflows cover concurrent Documents, both origins in one Document, thread switching, request replacement, Accept all/Reject all, and last-tab closure.

## Offline behavior

- [x] Existing local review of already-open suggestions remains available offline.
- [x] A Bubble Rewrite Request or chat suggestion request uses `connectivity/capabilities` and starts no request while unavailable.
- [x] Offline mode does not persist Bubble Rewrite Request suggestions or cache Document content.
- [x] Reconnection affects only new requests; it does not merge or relocate existing Document suggestions.

## Existing capabilities

- Inspected libraries and project abstractions: `suggestionStore`, `thread-history`, `chatThreadStore`, `useIdeChatRuntime`, `requestBubbleRewrite`, `Locked Range`, and suggestion decorations already provide the current review lifecycle.
- Reusable APIs, components, or utilities: `Suggestion Origin` in `CONTEXT.md`, the existing Active Suggestion UI, anchored matcher, and cancellation behavior from ADR 0009 are retained.
- Custom logic is necessary because the current global suggestion state stores one active Document marker, so a later Bubble Rewrite Request can associate accumulated suggestions with the wrong Document.

## Blocked by

- #178 - Establish persistent handle-backed Document identities.
- #179 - Share Document state across Explorer views.
- #180 - Retain Document identity through rename and move.

## Labels

- needs-triage
- architecture
- assistant
- editor

## Implementation notes

- Each open suggestion now records its canonical Document and its `chat` or `bubble` Suggestion Origin.
- Chat restoration retains the latest suggestion batch for each Document in the selected thread; a new chat request replaces only its thread/Document origin.
- Document-scoped Editor filtering makes bulk review act across both origins for that Document, while Active Suggestion remains the single-review target.
- Closing the final tab aborts local Bubble Rewrite Requests and removes the Document's volatile bubble-origin suggestions.

## Files changed

- `app/src/suggestions/types.ts`
- `app/src/suggestions/store.ts`
- `app/src/App.tsx`
- `app/src/components/EditorPanel.tsx`
- `app/src/__tests__/suggestions.test.ts`
- `app/src/__tests__/App.chat-persistence.test.tsx`

## Verification

- `npm --prefix app run test` — 566 passed, 7 skipped.
- `npm --prefix app run typecheck` — passed.
