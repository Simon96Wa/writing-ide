# Enable Branchable Message Editing and Regeneration

## Parent

- [Assistant-UI-First Chat Runtime](PRD.md)

## Type

AFK

## What to build

Persist conversation history as an assistant-ui message repository graph and expose standard editing, regeneration, and branch-picker behavior. Editing a past user message or regenerating an assistant reply must create an alternative branch while preserving the original branch and restoring the selected branch head after reload.

## Acceptance criteria

- [x] History persistence records parent links and selected branch heads in the adapter format required by the installed assistant-ui AI SDK runtime.
- [x] Editing an earlier user message produces a separate branch and keeps the original visible through the standard branch picker.
- [x] Regenerating an assistant answer produces an alternative without losing the previous answer.
- [x] Branch selection changes the visible transcript and survives reload without mixing messages from different branches.
- [x] Integration and adapter tests cover editing, regeneration, branch navigation, repository round-trip, cancellation/error paths, and accessible controls.

## Offline behavior

- [x] All saved branches remain readable and selectable offline.
- [x] Starting an edit/regenerate run follows the central assistant capability gate and makes no request when unavailable.
- [x] Interrupted or failed generation cannot corrupt the previously persisted branch graph.
- [x] Offline restoration and failed-run persistence cases are tested.

## Existing capabilities

- Inspected libraries and project abstractions: current thread messages are persisted as a linear array; assistant-ui persistence supports exported message repositories with parent identifiers and head selection.
- Reusable APIs, components, or utilities: IndexedDB history adapter, standard message actions and transcript from Issues 213–214, application request transport, server cancellation handling, and chat runtime tests.
- Custom logic is necessary because: IndexedDB serialization is app-owned; edit, regeneration, and branch behavior should come from assistant-ui rather than a new application conversation model.

## SDK documentation to follow

- Follow the [assistant-ui threads guide](https://www.assistant-ui.com/docs/runtimes/concepts/threads) and [persistence adapter reference](https://www.assistant-ui.com/docs/api-reference/adapters/persistence) for repository graph semantics.
- Verify branch-picker, message edit, and reload primitives in the current [assistant-ui documentation](https://www.assistant-ui.com/docs) for the installed package version.
- Check AI SDK message lifecycle behavior in the [assistant-ui AI SDK v7 guide](https://www.assistant-ui.com/docs/runtimes/ai-sdk/v7) before custom handling is considered.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

- [213 Persist Assistant-UI Threads in IndexedDB](213-persist-assistant-ui-threads-in-indexeddb.md)
- [214 Adopt Assistant-UI Chat Surface Standards](214-adopt-assistant-ui-chat-surface-standards.md)

## Labels

- needs-triage

## Implementation notes (2026-09-04)

- Preserved the adapter-format repository head while decoding AI SDK messages, and persist a selected branch head separately whenever the assistant-ui runtime changes branches. Parent links remain unchanged, so all alternatives remain valid offline.
- Added the documented `BranchPickerPrimitive` controls to each branched message. The existing assistant-ui edit and regenerate actions now expose alternate user and assistant branches through accessible previous/next controls.
- Applied the existing assistant capability gate to edit and regenerate controls as well as the inline edit submission. Persisted transcripts and branch selection remain readable offline, while no edit/regenerate request can start there.

### Files changed

- `app/src/assistant-ui/indexeddb-thread-adapter.tsx`
- `app/src/assistant-ui/indexeddb-thread-adapter.test.ts`
- `app/src/components/ChatPanel.tsx`
- `app/src/__tests__/ChatPanel.test.tsx`
- `app/src/styles/chat.css`

### Verification

- `npm.cmd run test -- src/__tests__/ChatPanel.test.tsx src/assistant-ui/indexeddb-thread-adapter.test.ts` passed (43 tests).
- `npm.cmd run test` passed.
- `npm.cmd run typecheck` passed.

### Notes for review

- Existing standard composer-cancellation coverage exercises the interrupted-run path; branch persistence retains previously committed graph nodes and only updates the selected head.
