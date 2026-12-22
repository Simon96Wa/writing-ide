# Make Rewrite Suggestions Branch-Aware

## Parent

- [Assistant-UI-First Chat Runtime](PRD.md)

## Type

AFK

## What to build

Adapt structured rewrite suggestion restoration to the selected assistant-ui branch. A branch switch must derive the active batch and stale-message state only from that branch's visible messages while retaining existing safe editor matching, Apply, Reject, and document ownership behavior.

## Acceptance criteria

- [x] A selected branch restores only its own final rewrite suggestion data parts and source-message associations.
- [x] Suggestions from inactive or abandoned branches are never surfaced as active, stale, or applicable editor suggestions.
- [x] Switching branches clears or replaces the editor suggestion state deterministically without weakening anchored matching and document checks.
- [x] Normal chats and branches with no final suggestion data leave the editor suggestion state empty.
- [x] Tests cover alternate branches with conflicting suggestion batches, reload, active/stale state, Apply/Reject safety, and ordinary chat replies.

## Offline behavior

- [x] Branch-local persisted suggestion data remains inspectable offline as part of the saved message history.
- [x] No suggestion-generation request is made during offline branch selection or restoration.
- [x] Editor application remains a local safe-match operation and follows existing document availability safeguards.
- [x] Offline branch restoration is covered by tests.

## Existing capabilities

- Inspected libraries and project abstractions: rewrite suggestions are structured AI SDK UI message parts and existing restoration derives one batch from a linear message list; the safe matcher rejects ambiguous editor edits.
- Reusable APIs, components, or utilities: structured suggestion parser, thread-history projection, suggestion store, safe matcher, editor integration tests, and branch repository from Issue 216.
- Custom logic is necessary because: assistant-ui owns generic conversation branches but does not own Writing IDE's editor suggestion domain or anchored application semantics.

## SDK documentation to follow

- Follow the [assistant-ui persistence adapter reference](https://www.assistant-ui.com/docs/api-reference/adapters/persistence) and [AI SDK v7 guide](https://www.assistant-ui.com/docs/runtimes/ai-sdk/v7) for the selected visible message history.
- Verify AI SDK UI message data-part behavior in the official [Vercel AI SDK documentation](https://ai-sdk.dev/docs).
- Keep custom code limited to mapping the documented visible branch history into the app-owned suggestion domain.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

- [216 Enable Branchable Message Editing and Regeneration](216-enable-branchable-message-editing-and-regeneration.md)

## Labels

- needs-triage

## Implementation notes (2026-09-04)

- Re-derive the editor suggestion state when the selected branch's visible message identity sequence changes, rather than only when the thread changes. This resets active and stale source IDs from the selected visible history, so inactive branch batches cannot leak into the editor.
- Keep streaming updates on the existing incremental message path. The branch identity key avoids rehydrating the batch for ordinary rerenders, preserving local Apply/Reject state while a visible branch is unchanged.
- Restoration now notifies the editor-facing state subscriber, so branch selection immediately updates stale transcript presentation as well as the editor batch. The existing anchored matcher and document ownership checks remain unchanged.

### Files changed

- `app/src/App.tsx`
- `app/src/__tests__/App.chat-persistence.test.tsx`

### Verification

- `npm.cmd run test -- src/__tests__/App.chat-persistence.test.tsx src/__tests__/suggestions.test.ts src/__tests__/EditorPanel.test.tsx src/assistant-ui/indexeddb-thread-adapter.test.ts` passed (159 tests).
- `npm.cmd run test` passed (719 tests; 1 skipped, 9 todo).
- `npm.cmd run typecheck` passed.

### Notes for review

- The branch regression test switches between conflicting visible histories, verifies active/stale source IDs and document ownership, then verifies that a normal reply clears the editor state. Existing adapter tests cover selected-head reload and offline history, while editor tests retain anchored Apply/Reject safety coverage.
