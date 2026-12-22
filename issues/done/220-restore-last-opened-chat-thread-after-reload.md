# Restore the Last Opened Chat Thread After Reload

## Type

AFK

## What to build

Persist the Chat Panel's settled view state in the existing IndexedDB-backed chat repository. When a writer opens an existing persisted chat session, a reload restores that exact session and its selected message branch even if another session has more recent message activity. A deliberate return to the session overview is restored as the overview. A newly created but unsent optimistic session has no durable assistant-ui remote ID, so a reload from that state safely opens the overview instead of selecting an unrelated older session.

Replace the `ai-writing-ide:chat-navigation-mode` Local Storage preference with this IndexedDB state; chat history, selected branch heads, and Chat Panel UI state remain locally owned and no server state is introduced.

## Acceptance criteria

- [x] Opening persisted session B after session A received the newest message, then reloading, displays session B and its persisted selected message branch.
- [x] The persisted view state is updated only with assistant-ui's settled remote thread IDs; an optimistic new unsent session is never stored as a fake or transient ID.
- [x] Reloading while a new unsent session was visible opens the session overview and never falls back to an unrelated persisted session.
- [x] Reloading after deliberately opening the session overview restores the overview; selecting or creating a session continues to enter its detail view.
- [x] A missing, malformed, deleted, or archived stored target leaves the app usable and falls back to the overview without changing another session's history or branch head.
- [x] `ai-writing-ide:chat-navigation-mode` and its Local Storage helpers are removed; no active production path reads or writes that key.
- [x] The implementation uses assistant-ui's documented controlled `threadId` / `onThreadIdChange` pattern so runtime selection and persisted selection cannot diverge.
- [x] Regression tests cover exact-session restoration despite recency ordering, overview restoration, the optimistic-new-session fallback, invalid persisted state, and branch-head preservation.

## Offline behavior

- [x] View-state restoration and fallback work entirely from IndexedDB without network connectivity or a server.
- [x] Reloading a locally stored completed chat remains readable while the assistant capability is unavailable.
- [x] IndexedDB read or write failures leave the Chat Panel usable, do not make a server request, and safely show the overview.
- [x] Offline and unavailable-storage paths are covered by tests.

## Implementation notes

- Bumped the `ai-writing-ide-chat` IndexedDB schema to v2 and added one versioned `view-state` record for the Chat Panel. The record is validated against a regular stored thread before restoration.
- Kept message graphs and branch heads in their existing adapter records. The view record only determines which remote thread (or overview) the controlled assistant-ui runtime displays.
- Passed `threadId` and `onThreadIdChange` through `useIdeChatRuntime`. Runtime callbacks are ignored until the IndexedDB hydration has completed, preventing the initial optimistic local thread from overwriting a saved remote selection.
- Removed the former Local Storage navigation helper and key. A storage failure retains an in-memory overview/detail interaction without any server request.

## Files changed

- `app/src/App.tsx`
- `app/src/assistant-ui/indexeddb-thread-adapter.tsx`
- `app/src/assistant-ui/chat-runtime.tsx`
- `app/src/components/ChatPanel.tsx`
- `app/src/assistant-ui/chat-navigation.ts` (removed)
- Related App, runtime-hook, and IndexedDB adapter tests.

## Verification

- `npm.cmd run test -- --run src/__tests__/App.chat-persistence.test.tsx src/assistant-ui/indexeddb-thread-adapter.test.ts src/assistant-ui/chat-runtime.hook.test.tsx` (22 passed)
- `npm.cmd run typecheck` (passed)

## Existing capabilities

- Inspected libraries and project abstractions: `useRemoteThreadListRuntime` in the installed assistant-ui runtime supports controlled thread selection through `threadId` and `onThreadIdChange`; `IndexedDbThreadRepository` already owns the versioned `ai-writing-ide-chat` thread, message, and branch-head records.
- Reusable APIs, components, or utilities: `createIndexedDbThreadAdapter`, `useIdeChatRuntime`, `assistantRuntime.threads.switchToThread`, `switchToNewThread`, `ThreadHistoryAdapter`, and existing App chat-persistence tests.
- Custom logic is necessary because a `RemoteThreadListAdapter` persists thread metadata and history but does not own the application's selected-thread/view preference. That preference must be persisted once beside the chat data and supplied through the documented controlled runtime API.

## SDK documentation to follow

- Follow the assistant-ui [runtime-hooks reference](https://www.assistant-ui.com/docs/api-reference/hooks/runtimes) for the controlled `threadId` / `onThreadIdChange` contract.
- Follow the assistant-ui [threads guide](https://www.assistant-ui.com/docs/runtimes/concepts/threads) and [persistence-adapter reference](https://www.assistant-ui.com/docs/api-reference/adapters/persistence); do not duplicate message-history or branch-head persistence.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None - can start immediately

## Labels

- needs-triage
