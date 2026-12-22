# Persist Assistant-UI Threads in IndexedDB

## Parent

- [Assistant-UI-First Chat Runtime](PRD.md)

## Type

AFK

## What to build

Replace the localStorage chat thread store with an IndexedDB-backed assistant-ui thread-list and history adapter. Deliver a visible, local-first path to create, open, switch, and restore regular chat sessions through the assistant-ui runtime; do not migrate or alter old localStorage chats.

## Acceptance criteria

- [x] A fresh IndexedDB chat repository starts empty and supports creating, selecting, and reloading multiple active sessions.
- [x] Thread metadata and AI SDK message history are persisted through documented assistant-ui adapter contracts, not duplicated in App-level state.
- [x] Legacy localStorage chat records are neither read, migrated, changed, nor deleted.
- [x] Browser reload restores persisted IndexedDB conversations and a valid selected session without displaying messages in the wrong session.
- [x] The retired localStorage chat store and the App-level thread orchestration it existed for have no active fallback path.
- [x] Adapter contract and application integration tests cover normal storage, empty state, reload, invalid storage, and legacy-data non-migration.

## Offline behavior

- [x] IndexedDB sessions and messages remain readable with no network connection or local server.
- [x] A new send continues to obey the central assistant-availability gate.
- [x] Storage errors leave the panel usable with a clear non-network failure state and never trigger a server request.
- [x] Offline reload and unavailable-server behavior are covered by tests.

## Existing capabilities

- Inspected libraries and project abstractions: browser IndexedDB is already a versioned persistence authority for restorable documents; the current chat store is a localStorage-backed linear `UIMessage[]` store.
- Reusable APIs, components, or utilities: the existing IndexedDB transaction patterns, assistant-ui runtime provider, chat request transport, app-level chat persistence seam, and chat persistence tests.
- Custom logic is necessary because: assistant-ui exposes storage adapters, but Writing IDE needs a local IndexedDB implementation instead of AssistantCloud or a hosted database.

## SDK documentation to follow

- Follow the official [assistant-ui threads guide](https://www.assistant-ui.com/docs/runtimes/concepts/threads) and [persistence adapter reference](https://www.assistant-ui.com/docs/api-reference/adapters/persistence).
- Cross-check the AI SDK runtime's required history message format in the [assistant-ui AI SDK v7 guide](https://www.assistant-ui.com/docs/runtimes/ai-sdk/v7).
- Prefer the documented adapters over a new custom thread store; any local IndexedDB-specific code belongs only behind those adapter interfaces.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None.

## Labels

- needs-triage

## Iteration notes

- Implemented an IndexedDB-backed assistant-ui `RemoteThreadListAdapter` and per-thread `ThreadHistoryAdapter` in `app/src/assistant-ui/indexeddb-thread-adapter.tsx`. It uses a dedicated versioned `ai-writing-ide-chat` database with thread, message, and selected-head stores; it does not inspect, migrate, update, or delete the legacy chat localStorage keys.
- The adapter implements the AI SDK v7-required `withFormat` bridge so assistant-ui owns the persisted AI SDK history format rather than App-level `UIMessage[]` state. The App now creates that adapter, runs the assistant-ui multi-thread runtime through it, and derives only panel summaries from runtime thread-list state.
- Added adapter contract tests for an empty repository, multiple reloadable sessions, persisted branch/head state, malformed records, and legacy localStorage non-migration. Updated runtime and App persistence seam tests to exercise the adapter path.
- Files changed: `app/src/assistant-ui/indexeddb-thread-adapter.tsx`, `app/src/assistant-ui/indexeddb-thread-adapter.test.ts`, `app/src/assistant-ui/chat-runtime.tsx`, `app/src/assistant-ui/chat-runtime.hook.test.tsx`, `app/src/App.tsx`, `app/src/__tests__/App.chat-persistence.test.tsx`.
- Corrected the two `RemoteThreadListRuntime` creation races exposed by real multi-session use. An unsent assistant-ui thread has only an optimistic local ID and no `remoteId`; App-level summary sync now retains that active draft instead of reselecting the first persisted session. The overview flow also waits for `switchToNewThread()` to finish mounting the new thread runtime before appending the captured prompt, so the first message is delivered and persisted with its newly created IndexedDB session.
- Added App persistence regressions for both paths: an optimistic thread cannot fall back to the first saved thread, and an overview prompt is withheld until the new thread switch resolves before being sent.

## Verification and review handoff

- The test environment now installs an IndexedDB implementation through `fake-indexeddb`; it is test-only and does not create a browser localStorage fallback or migration path.
- `npm.cmd run test` now uses one Vitest worker and the verbose reporter. This prevents Windows worker-memory contention and shows active test progress instead of appearing stalled at the `RUN` header.
- Full-suite verification completed in eight serial shards: all executed test files passed; the only non-passing entries are the four pre-existing `todo` tests in `threadStore.contract.test.ts`.
- `npm.cmd run typecheck` passed.
- After the optimistic-thread and overview-first-message fixes: `npm.cmd run typecheck`, `npm.cmd run lint`, and `npm.cmd test -- --run src/__tests__/ChatPanel.test.tsx src/__tests__/App.chat-persistence.test.tsx` passed (43 tests).
