# Remove the Internal assistant-ui Runtime Facade

## Parent

Follow-up to #212 Assistant-UI-First Chat Runtime and #223 Restore Documented Background Thread Runtime.

## Type

AFK

## What to build

After assistant-ui releases the upstream boundary selected in ADR 0014, upgrade to that package line and replace the remaining private compatibility bridge with the supported `AISDKThreads` composition. #242 has already removed the App-facing and test-facing facade; this issue removes the remaining host/provider bridge while preserving Writingi's app-owned request enrichment, IndexedDB adapter, background run behavior, controlled chat view state, and branch-scoped rewrite Suggestion derivation.

Before implementation, verify the exact released assistant-ui package set against its documentation, public type declarations, changelog, and a focused provider-backed spike. Do not assume that an API described by a later package line exists in the version being upgraded to.

## Acceptance criteria

- [ ] The implementation follows the recorded #236 decision and uses only public, versioned assistant-ui APIs outside the explicitly approved compatibility boundary.
- [ ] Remove direct imports from `@assistant-ui/core/store/internal` and every remaining `__internal_*` call outside the approved boundary. `activeThreadRuntimes` must not be reintroduced; #242 has already removed it.
- [ ] Remove the remaining `IdeChatRuntimeHost` listener plumbing, App message mirror, dedicated `reloadThreadList` operation, and `useIdeChatRuntime` return surface once their supported provider-scoped replacements are in place. The hand-built `thread`/`threads` facade, wait-for-thread-switch helper, `exportExternalState` forwarding, and `ChatFinishEvent`/`onFinish` forwarding were retired by #242 and must not return.
- [ ] Remove the App-facing runtime-state mirror: `AssistantRuntimeState`, `AssistantRuntimeStateBridge`, `onStateChange`, `assistantRuntimeState`, and `handleAssistantRuntimeStateChange`. Move loading/running reads to provider-scoped consumers using the supported state hooks, unless a documented public `AISDKThreads` replacement requires a narrower controlled state bridge.
- [ ] Replace the custom `AssistantRuntimeBoundary` client-extension path (`createAssistantClient`, `AuiProvider extends`, `useSyncExternalStore`, and the current `ThreadPrimitive.ViewportProvider` wrapper) with the released public provider composition. Retain a viewport provider only when the upgraded public API demonstrably still requires it.
- [ ] Preserve #237's provider-owned Thread lifecycle: `ChatPanel` continues to compose `ThreadListPrimitive`, `ThreadListItemPrimitive`, and `ThreadListItemMorePrimitive` directly beneath the released provider. Do not reintroduce App-owned Thread summaries, lifecycle callback props, overview-to-new-thread send handoffs, or a `ContextMenu` session-lifecycle path.
- [ ] Carry #239's reduced persistence contract through the migration: `history.withFormat` and the documented targeted branch-change callback (or its public successor) remain the only message/selected-Branch persistence path. Do not replace them with a whole-store subscription, a facade message snapshot, or `exportExternalState`.
- [ ] `App` reads only the minimum supported runtime state needed for Writingi domain behavior: controlled chat view state, request-context enrichment, and branch-scoped rewrite Suggestions.
- [ ] Existing background Threads still run, persist, display their running state, complete independently, and cancel only at their originating Thread after a switch.
- [ ] Preserve #240's provider-scoped transport-error contract through the migration: an active Thread alone displays its failed request, a successful follow-up clears or replaces that error, background-Thread errors never leak after switching, and offline/capability notices retain precedence.
- [ ] Retain #242's provider-backed Thread-list, Composer, Branch-Picker, background-run, cancellation, first-send, and error-recovery contracts through the released provider composition. Remove only the remaining bridge-specific test setup and mocks; do not restore facade-shape tests, `chat-runtime.hook.test.tsx`, or direct facade calls such as `runtime.threads.getById(...).cancelRun()`.
- [ ] Retain the app-owned transport and domain boundaries while deleting the facade: request-context enrichment, `AssistantChatTransport` configuration, client timestamps, IndexedDB adapters, and branch-scoped rewrite Suggestion derivation are not runtime shims and must continue to work through the supported public integration points.
- [ ] Before changing production runtime code, verify that the selected released package line publicly and versionedly supports all of the following together: a custom `RemoteThreadListAdapter`; controlled `threadId`/`onThreadIdChange`; per-Thread AI SDK v7 transport and runtime options; the adapter's per-Thread history adapters; and `backgroundThreads`. Record the package versions, source links, and the provider-backed spike result in this issue.
- [ ] During that verification, distinguish SDK-owned lifecycle behavior from Writingi-owned boundaries. The released provider must own Thread creation, selection, background runs, cancellation, loading/running/error reads, and Thread-list UI state. Writingi continues to own only its storage adapter, `withFormat` persistence implementation, request-context and settings enrichment, capability/offline policy, client timestamp metadata, title request configuration, and branch-scoped rewrite Suggestion derivation.
- [ ] Re-evaluate the two intentionally unstable or transitional seams before migration: use a documented stable successor for `unstable_onBranchChange` if one exists, and remove the timestamp/message conversion helper only if the released API supplies an equivalent stable persistence contract. Otherwise retain both as narrowly tested Writingi integration code.

## Offline behavior

- [ ] IndexedDB-backed Thread history remains readable without the assistant service.
- [ ] The supported runtime boundary continues to route send availability through `connectivity/capabilities` and adds no server-side chat persistence or cache.
- [ ] Tests cover offline history reading, unavailable assistant capability, Thread-scoped transport-error recovery and precedence, background Thread isolation, and cancellation after a Thread switch.

## Existing capabilities

- Inspected libraries and project abstractions: `RemoteThreadList`, `withKey`, `AssistantChatTransport`, `useAISDKRuntime`, `useAISDKError`, `AssistantRuntimeBoundary`, `createIndexedDbThreadAdapter`, the #237 runtime-scoped thread-list primitives, the #239 format/branch-head persistence path, #240's provider-backed Thread-scoped error/recovery coverage, controlled chat view state, and the provider-backed background Thread tests.
- Reusable APIs, components, or utilities: the public APIs and any tightly scoped compatibility boundary approved in #236; `ThreadListPrimitive`/`ThreadListItemPrimitive`/`ThreadListItemMorePrimitive`; the app-owned request transport extension and branch-scoped suggestion derivation remain outside generic runtime ownership.
- SDK references: [assistant-ui AI SDK v7](https://www.assistant-ui.com/docs/runtimes/ai-sdk/v7), [assistant-ui Threads](https://www.assistant-ui.com/docs/runtimes/concepts/threads), and [assistant-ui custom persistence](https://www.assistant-ui.com/docs/integrations/persistence/custom-adapter).
- Custom logic is necessary only where the #236 decision documents a package limitation. It must be confined to one compatibility module with contract tests, not leak a simulated assistant-ui API to the application.

## Recommended LLM reasoning

- Model: gpt-6-astra
- Reasoning effort: xhigh

## Blocked by

- The release of assistant-ui's public `AISDKThreads` support for a custom `RemoteThreadListAdapter`, as recorded in [ADR 0014](../../docs/adr/0014-assistant-ui-owns-background-thread-orchestration.md).

## Labels

- needs-triage
- chat
- architecture
- assistant-ui

## Blocker verification (2026-09-11)

- Rechecked the published package line before changing the runtime. `@assistant-ui/ai-sdk` still reports `0.0.4` as its `latest` release, which is also the installed version.
- The released public `AISDKThreadsOptions` supports an in-memory list or `cloud`; it does not accept Writingi's custom `RemoteThreadListAdapter`. The public `RemoteThreadList` entry now supports custom adapters and `backgroundThreads`, and `@assistant-ui/ai-sdk` exports `AISDKChat`, but that single-Thread resource binds its own fallback Thread-list item rather than the ambient remote-list item. It therefore cannot preserve adapter initialization when used as the `RemoteThreadList.thread` body.
- Composing those entries locally would still require recreating the private `ThreadClient`/runtime wiring that this issue must remove. That would violate ADR 0014 and the first two acceptance criteria instead of completing the migration.
- #242 has removed the public facade, facade-only tests, and the duplicate Thread lifecycle registry without removing the still-required bridge. The remaining bridge uses `ThreadClient`, the transport's Thread-list binding, host/provider composition, and narrow App message/loading mirrors. Removing those pieces before the supported boundary exists would regress IndexedDB history, controlled Thread selection, branch-scoped Suggestions, or background-Thread isolation. The issue remains in `issues/backlog/` until assistant-ui releases the required public integration (or a separate decision explicitly selects the documented compatibility fallback).

## Preparatory completion (#242, 2026-09-11)

- `useIdeChatRuntime` now exposes only the temporary App message mirror, a dedicated `reloadThreadList` operation, and `runtimeHost` for the private provider bridge. Its hand-built runtime object, imperative `sendMessage`, Thread registry, simulated Thread controls, and completion callback have been removed.
- `chat-runtime.hook.test.tsx` and facade-shaped App mocks were removed. Background Thread selection and cancellation now use `ThreadListPrimitive`/`ThreadListItemPrimitive` and `ComposerPrimitive`; branch restoration uses `BranchPickerPrimitive`.
- The preparatory implementation passed the full test suite (45 files, 746 tests, one existing skip), typecheck, lint with no errors, and a source/test search for the retired facade surface.

## SDK alignment findings (2026-09-11)

- The custom IndexedDB implementation is a supported application integration, not an assistant-ui lifecycle replacement: assistant-ui's documented custom-persistence contract requires a `RemoteThreadListAdapter` for Thread metadata and a `ThreadHistoryAdapter.withFormat` implementation for per-Thread AI SDK message persistence. Writingi's adapter follows that seam, including initialization before the first persisted message.
- Writingi's request-context enrichment and `/api/chat` settings remain application-owned. `AssistantChatTransport` is the correct SDK transport extension point; replacing the request contract with generic SDK defaults would lose Writingi document context, selected-text overrides, response mode, and output-schema selection.
- The current `unstable_onBranchChange` callback is documented but explicitly unstable. There is no stable released replacement to adopt yet, so its removal is conditional on the pre-implementation SDK verification.
- The remaining non-domain code is the blocked compatibility bridge: `IdeChatRuntimeHost`, `ThreadClient`, transport Thread-list binding, the narrow App message/loading mirrors, and the custom provider composition. These must be replaced by the released provider API, not retained as a second local runtime. #242 has already removed the separate active-Thread registry and simulated Thread API.

## Files changed

- `issues/backlog/241-remove-internal-assistant-ui-runtime-facade.md` (blocker evidence, SDK-alignment findings, and #242 scope alignment)

## Notes for next iteration

- Recheck the public `AISDKThreads` options and package dist-tags. Once a custom `RemoteThreadListAdapter` (or a public per-Thread AI SDK resource) is released, complete the required pre-implementation SDK verification, upgrade the coherent assistant-ui package set, and execute #242's provider-backed migration contracts before deleting the remaining private bridge.
