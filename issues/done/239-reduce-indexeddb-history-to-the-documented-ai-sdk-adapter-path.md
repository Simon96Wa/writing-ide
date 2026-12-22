# Reduce IndexedDB History to the Documented AI SDK Adapter Path

## Parent

Follow-up to #212 Assistant-UI-First Chat Runtime, #213 Persist assistant-ui Threads in IndexedDB, and #216 Enable Branchable Message Editing and Regeneration.

## Type

AFK

## What to build

Keep Writingi's local-first IndexedDB message graph while reducing it to the assistant-ui AI SDK persistence path that actually runs. Persist an explicitly selected Branch head through the AI SDK runtime callback and retain exact branch restoration after reload, without a whole-store subscription or a duplicate, unused message-repository API. Keep that persistence contract independent of the transitional `useIdeChatRuntime` facade so #241 can replace the runtime boundary without another history migration.

## Acceptance criteria

- [x] `RepositoryHistoryAdapter.withFormat` remains the sole production message persistence path and continues to round-trip AI SDK formatted message graph records through `fmt.encode` and `fmt.decode`.
- [x] The selected Branch head is persisted through `unstable_onBranchChange` or the public successor documented for the installed package version, and reload restores that selected Branch rather than merely the latest message.
- [x] Remove the whole-assistant-store subscription in `usePersistedBranchHead` once the targeted branch-change callback owns the update.
- [x] Reduce the history adapter's top-level `load` and `append` implementations to the required compatibility shim and delete `asRepository` plus the duplicate repository load/append/update/delete path that AI SDK `useChatRuntime` does not consume.
- [x] Move `InMemoryThreadRepository` from the production adapter module to a test-only utility and keep adapter contract tests focused on IndexedDB behavior and the documented format path.
- [x] Tests cover append, update, delete, malformed stored data, branch selection, reload restoration, and unavailable IndexedDB without testing removed duplicate APIs.
- [x] The retained `history.withFormat` and targeted branch-change contract do not depend on `useIdeChatRuntime`'s `runtime`, `runtimeHost`, or exported external message snapshot; #241 can carry them unchanged to the released public provider boundary.

## Offline behavior

- [x] The full visible selected Branch remains readable from IndexedDB with no network connection.
- [x] Branch selection, persistence, and malformed-record recovery make no server request and do not touch legacy localStorage chat keys.
- [x] Tests cover unavailable storage and offline branch restoration.

## Existing capabilities

- Inspected libraries and project abstractions: `ThreadHistoryAdapter.withFormat`, `RepositoryHistoryAdapter`, `IndexedDbThreadRepository`, branch-head records, `useAISDKRuntime`, and current adapter contract tests.
- Reusable APIs, components, or utilities: `fmt.encode`, `fmt.decode`, `fmt.getId`, `unstable_onBranchChange`, IndexedDB transaction helpers, and the existing message graph schema.
- SDK references: [assistant-ui custom thread persistence](https://www.assistant-ui.com/docs/integrations/persistence/custom-adapter), [assistant-ui persistence adapter reference](https://www.assistant-ui.com/docs/api-reference/adapters/persistence), and [assistant-ui AI SDK v7 branch changes](https://www.assistant-ui.com/docs/runtimes/ai-sdk/v7).
- Custom logic is necessary only for the browser IndexedDB repository and its graph schema; assistant-ui owns format conversion and the runtime's selected-branch signal.

## Recommended LLM reasoning

- Model: gpt-5.6-sol
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- chat
- indexeddb
- assistant-ui

## Iteration notes

- Kept `RepositoryHistoryAdapter.withFormat` as the only message-writing implementation. Its required top-level `load` and `append` face is now an inert compatibility shim; `asRepository` and the repository-level exported-message `load`/`append`/`update`/`delete` implementation were removed.
- Replaced `usePersistedBranchHead` and its whole assistant-store subscription with a targeted `unstable_onBranchChange` forwarder. The IndexedDB adapter persists the callback's canonical `headId` for the active remote Thread; an integration test switches an actual AI SDK runtime Branch and restores the same visible Branch after remount.
- Formatted updates preserve an already selected Branch head. Deleting the selected formatted message walks back to its surviving parent instead of selecting an unrelated latest Branch.
- Moved `InMemoryThreadRepository` to `app/src/assistant-ui/test-utils/in-memory-thread-repository.ts`. Adapter contract tests now use `fake-indexeddb` and exercise `fmt.encode`/`fmt.decode`, append, update, delete, malformed/orphaned/wrong-format records, exact Branch restoration, unavailable storage, thread graph deletion, and offline title behavior.
- Files changed for this issue: `app/src/assistant-ui/indexeddb-thread-adapter.tsx`, `app/src/assistant-ui/indexeddb-thread-adapter.test.ts`, `app/src/assistant-ui/indexeddb-branch-persistence.integration.test.tsx`, `app/src/assistant-ui/chat-runtime.tsx`, `app/src/assistant-ui/chat-runtime.background.integration.test.tsx`, and `app/src/assistant-ui/test-utils/in-memory-thread-repository.ts`.
- Verification: `npm.cmd run test` passed all 46 test files (749 passed, 1 existing skipped); `npm.cmd run typecheck` passed.
- Blockers/next iteration: none. Issue #241 can forward the same targeted Branch callback to the released provider boundary without depending on the transitional facade's `runtime`, `runtimeHost`, or exported external-message snapshot.
