# assistant-ui owns background Thread orchestration

Writingi will adopt a released assistant-ui package line in which the public `AISDKThreads` entry accepts a custom `RemoteThreadListAdapter` and controlled Thread selection while retaining `backgroundThreads`. Until that upstream API exists, the current runtime bridge remains frozen as transitional code; its App-facing facade is removed after the supported package is released and verified.

## Status

Accepted on 2026-09-11. The selected route is an upstream assistant-ui contribution followed by a package upgrade.

## Evidence

The installed line is `@assistant-ui/react` 0.15.17, `@assistant-ui/ai-sdk` 0.0.4, `@assistant-ui/core` 0.3.17, `@assistant-ui/store` 0.3.12, and `@assistant-ui/tap` 0.9.16, with AI SDK 7.0.92 and `@ai-sdk/react` 4.0.95. The checked candidate set is `@assistant-ui/react` 0.15.18, `@assistant-ui/ai-sdk` 0.0.4, `@assistant-ui/core` 0.3.17, `@assistant-ui/store` 0.3.12, and `@assistant-ui/tap` 0.9.16. The React 0.15.18 patch notes contain no relevant Thread-runtime change; the AI SDK 0.0.4 changelog adds background continuation to cloud-backed `AISDKThreads`, not to custom adapters.

The public `RemoteThreadList` entry supports the custom adapter, `threadId`/`onThreadIdChange`, keyed Thread resources, and `backgroundThreads`. The public AI SDK v7 package provides `AISDKChat`, `AISDKThreads`, `useChatRuntime`, and `useAISDKRuntime`. However, `AISDKThreads` accepts a cloud-backed list or an in-memory list, not a custom `RemoteThreadListAdapter`, and assistant-ui exposes no public AI-SDK Thread-body resource for the `RemoteThreadList.thread` factory. Composing these pieces today therefore still requires `ThreadClient` from `@assistant-ui/core/store/internal` and private transport/runtime methods.

Sources checked: the [runtime-hook API](https://www.assistant-ui.com/docs/api-reference/hooks/runtimes), [Threads guide](https://www.assistant-ui.com/docs/runtimes/concepts/threads), [AI SDK v7 guide](https://www.assistant-ui.com/docs/runtimes/ai-sdk/v7), [assistant-ui changelog](https://www.assistant-ui.com/changelog), and the [`@assistant-ui/react` 0.15.18 release](https://github.com/assistant-ui/assistant-ui/releases/tag/%40assistant-ui%2Freact%400.15.18).

## Current implementation and upstream status

The current bridge is active production code for the installed package line, not dormant code awaiting an SDK update. It deliberately uses the private seams that the current public API cannot express so IndexedDB history, controlled selection, and independent background runs work today. Only its removal targets a future assistant-ui release; no current Writingi code calls an unpublished API.

The relevant upstream design discussion, [#6009: thread list: unify birth on tap resources](https://github.com/assistant-ui/assistant-ui/issues/6009), describes moving remote Thread creation to TAP resources before exposing a public remote/custom-adapter list resource. At the time of this decision it has no assignee, milestone, or implementation pull request, so it establishes a technical direction rather than a release date.

## Required upstream boundary

The preferred upstream change extends `AISDKThreads` with a custom `RemoteThreadListAdapter` option and applies the existing background Thread orchestration to that adapter. The same public entry must accept `threadId`, `onThreadIdChange`, a per-Thread transport factory, AI SDK v7 runtime options, and the adapter's Thread-scoped history adapters. A public per-Thread AI SDK resource would also satisfy the requirement, but extending `AISDKThreads` keeps its existing private Thread-client wiring inside assistant-ui.

Once released, Writingi upgrades the related assistant-ui packages as one verified set and constructs the provider directly from `AuiConfig` and `AISDKThreads`. The transport factory continues to prepare `POST /api/chat` according to ADR 0002. The IndexedDB adapter remains the authority for Thread metadata, messages, selected branch, and offline reads; `connectivity/capabilities` remains the authority for sends, title generation, and resume availability.

## Migration inventory

The implementation follow-up removes `IdeChatRuntimeHost`, `activeThreadRuntimes`, `waitForThreadSwitch`, the hand-built `runtime.thread`/`runtime.threads` facade, and the custom client-extension work in `AssistantRuntimeBoundary`. It also removes the `ThreadClient` import from `@assistant-ui/core/store/internal`, `AssistantChatTransport.__internal_setGetThreadListItem`, and `client.thread.__internal_getRuntime`. Direct `createAssistantClient`, `resource`, and `useResource` usage that exists only to host that facade disappears with it. No new application code may depend on these seams while the upstream change is pending.

The provider-backed background-Thread integration test is the executable migration contract: one Thread continues streaming after selection moves to another Thread, the second Thread can complete independently, and cancellation targets only the originating Thread. Existing offline ChatPanel and App tests additionally require persisted history to remain visible and prevent a request when assistant capability is unavailable. The upstream implementation must pass these contracts before the bridge is deleted.

## Consequences

This delays removal of the bridge until assistant-ui publishes the necessary API, but avoids establishing another local runtime abstraction. If the upstream proposal is declined, the fallback is one isolated compatibility module with the same executable contracts and a removal condition tied to a public assistant-ui replacement.

Issue #235 is superseded as an architectural implementation path. Its compact overflow behavior remains a UI requirement for #237, which should compose it through `ThreadListItemMorePrimitive`; the custom session-list and `ContextMenu` lifecycle are removed with the retiring App-owned session UI.
