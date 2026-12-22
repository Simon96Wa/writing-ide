# Retire Obsolete Assistant Runtime Facade Surface

## Parent

Preparatory follow-up to #241 Remove the Internal assistant-ui Runtime Facade.

## Type

AFK

## What to build

Reduce Writingi's transitional assistant-ui runtime boundary to the smallest surface still required while #241 remains blocked on the released `AISDKThreads` custom-adapter API. Remove the retired App-facing and test-facing facade that duplicates assistant-ui Thread lifecycle state, while preserving the necessary private compatibility bridge for the custom IndexedDB `RemoteThreadListAdapter`, App-owned rewrite Suggestion derivation, controlled chat view state, and background Thread behavior.

## Acceptance criteria

- [x] Remove the unused `ChatFinishEvent` type, `onFinish` option/ref/forwarding, and any supporting timestamp-forwarding code that has no remaining production consumer.
- [x] Replace `useIdeChatRuntime`'s hand-built `runtime` object and `sendMessage` return value with the narrow public-to-App operations that remain necessary. `App` receives a dedicated Thread-list reload operation rather than `runtime.threads.reload()`.
- [x] Delete all facade-only Thread controls: `runtime.thread`, `runtime.threads.getState`, `mainItem`, `getItemById`, `getById`, `switchToThread`, and `switchToNewThread`; `activeThreadRuntimes`; and `waitForThreadSwitch`.
- [x] Retain only the minimal runtime notification needed by the still-required App message mirror. Do not retain an active-Thread runtime registry, a simulated Thread API, or a second Thread-lifecycle state machine.
- [x] Remove `chat-runtime.hook.test.tsx` and any test helpers or mocks that assert the retired facade's object shape, private calls, or imperative Thread access.
- [x] Rewrite affected background-run, cancellation, first-send, branch-restoration, and transport-error tests as provider-backed behavior tests. Exercise Thread selection and cancellation through documented Thread-list and Composer primitives or supported provider-scoped state, never through the retired facade.
- [x] Replace or remove `App` test mocks only where they emulate retired facade members. Preserve focused App/domain tests and retain the behavior contracts from #237, #238, #239, and #240.
- [x] No production code outside the explicitly retained compatibility boundary retains a duplicate Thread lifecycle implementation, a redundant run registry, or an unused facade callback.
- [x] Do not remove the still-required private compatibility bridge (`ThreadClient`, the transport's thread-list binding, host/provider composition), the App message mirror, or the provider-to-App loading-state bridge; those remain the explicit scope of #241 after its upstream replacement exists.

## Offline behavior

- [x] IndexedDB-backed regular and archived Threads remain readable without the assistant service.
- [x] Capability-gated sends, local title generation, branch restoration, and cancellation retain their current behavior and issue no silent network request while unavailable.
- [x] Provider-backed tests cover offline history reading, first-send persistence, background-Thread isolation, cancellation after a switch, branch restoration, and Thread-scoped error precedence without using facade-only controls.

## Existing capabilities

- Inspected libraries and project abstractions: `RemoteThreadList` with `backgroundThreads`, `ThreadListPrimitive`, `ThreadListItemPrimitive`, `ComposerPrimitive.Cancel`, `useAuiState`, `useAISDKError`, `AssistantChatTransport`, `RepositoryHistoryAdapter.withFormat`, `unstable_onBranchChange`, `AssistantRuntimeBoundary`, and `useIdeChatRuntime`.
- Reusable APIs, components, or utilities: provider-backed Thread-list controls, Composer cancellation, `createIndexedDbThreadAdapter`, `InMemoryThreadRepository`, the background-Thread integration test harness, and the branch-persistence integration contract.
- Custom logic is necessary only for the existing custom IndexedDB adapter bridge, request-context enrichment, client timestamps, App-owned rewrite Suggestion derivation, and the temporary provider-to-App message/loading boundaries. No new facade or compatibility API is necessary.

## Recommended LLM reasoning

- Model: gpt-5.6-terra
- Reasoning effort: high

## Blocked by

None - can start immediately. This issue deliberately leaves #241's upstream-blocked adapter/runtime bridge in place.

## Labels

- needs-triage
- chat
- architecture
- assistant-ui
- testing

## Implementation notes

### Key decisions

- `useIdeChatRuntime` now exposes only the App message mirror, a dedicated `reloadThreadList` operation, and the `runtimeHost` required by the temporary provider compatibility bridge. It no longer returns a simulated runtime or an imperative send operation.
- Runtime Threads notify the message mirror directly through the existing host subscription. No Thread runtime is stored, indexed, or exposed, so background behavior remains provider-owned without a second run or lifecycle registry.
- Client timestamps continue to be attached when Composer messages enter the AI SDK runtime. The unconsumed completion-time timestamp mutation and its helper were removed with `onFinish`.
- Provider behavior tests select Threads through `ThreadListPrimitive`/`ThreadListItemPrimitive`, send and cancel through `ComposerPrimitive`, and restore a Branch through `BranchPickerPrimitive`.

### Files changed

- `app/src/App.tsx`
- `app/src/__tests__/App.chat-persistence.test.tsx`
- `app/src/assistant-ui/chat-runtime.tsx`
- `app/src/assistant-ui/chat-runtime.background.integration.test.tsx`
- `app/src/assistant-ui/chat-runtime.hook.test.tsx` (deleted)
- `app/src/assistant-ui/indexeddb-branch-persistence.integration.test.tsx`
- `app/src/assistant-ui/message-timestamps.ts`

### Verification

- `npm.cmd run test` - 45 test files passed; 746 tests passed and 1 existing test skipped.
- `npm.cmd run typecheck` - passed.
- `npm.cmd run lint` - passed with 0 errors and 78 existing warnings.
- Source/test retired-surface search and `git diff --check` - passed; remaining `runtime.thread` matches belong to assistant-ui runtimes inside the explicitly retained compatibility boundary or unrelated public test runtimes. Historical planning references remain in ADR 0014 and issue files.

### Blockers or next iteration

- None for #242. Issue #241 still owns removal of the private `ThreadClient`, transport thread-list binding, host/provider composition, App message mirror, and provider-to-App loading bridge after the required released assistant-ui API exists.
