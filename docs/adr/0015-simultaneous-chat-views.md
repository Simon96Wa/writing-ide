# Two Chat views on one assistant-ui Thread list

Status: Superseded by the reduced Split-View scope. Only one Chat tab is planned; this proposal was not accepted and is retained as historical research. Neither an upstream two-view API nor human review of this proposal blocks the single-tab work. ADR 0014 remains applicable.

Proposed for human review in #310. Recommend keeping simultaneous Thread views in #311 blocked until a released public API can bind two views to independently selected Threads on the same list. [ADR 0014](0014-assistant-ui-owns-background-thread-orchestration.md) governs the AI SDK adapter bridge. Its proposed adapter upgrade alone would still require the view contract below.

## Evidence from the installed packages

Checked @assistant-ui/react 0.15.17, @assistant-ui/core 0.3.17, @assistant-ui/ai-sdk 0.0.4, ai 7.0.92 and @ai-sdk/react 4.0.95 against the [Threads guide](https://www.assistant-ui.com/docs/runtimes/concepts/threads) and [AI SDK guide](https://www.assistant-ui.com/docs/runtimes/ai-sdk/v7). The installed declarations determine what this build can use.

In [chat-runtime.tsx](../../app/src/assistant-ui/chat-runtime.tsx), IdeChatRuntimeHost owns one controlled RemoteThreadList. Its keyed resources keep visited Threads alive. AssistantRuntimeBoundary extends one client and AssistantRuntimeStateBridge reads its current thread. Two copies of the same boundary would follow the same selection.

The following in-memory TypeScript probe against the app's public React entry produced TS2345 on the last call only.

```ts
import { useAui } from '@assistant-ui/react'
const a = useAui()
a.threads.item({ id: 'A' })
a.threads.thread('main')
a.threads.thread({ id: 'A' })
```

In @assistant-ui/core, src/store/scopes/threads.ts allows only "main" for thread. In src/react/client/RemoteThreadList.ts the implementation returns mainThreadClient.methods and exposes main in state. An item ID selects list metadata. The separate ThreadListRuntime.getById API requires an AssistantRuntime. The host exposes a store client, and ThreadsMethods provides only an internal runtime getter. In @assistant-ui/ai-sdk, src/runtime/AISDKThreads.ts offers cloud or memory list ownership. Neither supplies the missing view binding for this IndexedDB list.

The [provider integration test](../../app/src/assistant-ui/chat-runtime.background.integration.test.tsx#L323) passed with the filter `switched-away`. A streams, selection moves to B, B finishes, then the user returns to A to cancel it. This exercises one mounted input. Simultaneous controls and removing a view during a run remain unverified.

## Proposed integration

Request a public assistant-ui provider or equivalent scoped client that resolves a Thread by ID on the shared list, loads an unvisited ID, and binds messages, composer, list item, transport and cancellation together. A view must be able to release its subscription while the host retains a running resource. Require independent new-Thread creation too, since two overview tabs may both send their first prompt before either gets a persistent ID.

Keep the host above the groups. Give each view its own viewport and scoped state subscription. Route message export, errors and send callbacks by originating Thread even when focus moves. Writingi owns tab identity, overview navigation and duplicate focus. Bind a new local ID to its persisted ID on initialization. Restore only valid assignments. Keep pending attachments and unsent text per tab in memory, transfer them to the selected composer once and confirm before discarding. Use the existing IndexedDB adapter for history and branches.

Run App's confirmSuggestionThreadChange before committing an active Thread change, including focus changes between visible Chats. Refusal preserves selection and proposals. Keep confirmSuggestionRequest on send and bind late results to the originating Thread and Document. Closing a view alone preserves Suggestions.

This route depends on an upstream release. A separate host per tab would require coordination of list refresh, duplicate ownership and retention after close. Sharing IndexedDB alone cannot reconnect a live stream. If upstream declines, review an isolated compatibility change under ADR 0014 with an explicit replacement condition before implementation. Keep the current private bridge frozen. A reduced product scope with one interactive Chat would require revising the PRD.

## Release and implementation checks

1. Extend RuntimeProbe with two visible Chat panels on one host. Open persisted A and B directly. Type distinct drafts, add different attachments and navigate B to C. Assert A keeps its messages, input and attachments. Exercise two first sends and verify distinct persisted identities.
2. Interleave deltas in A and B. Cancel A while B runs and verify only A's request aborts. Close B during streaming, reopen during the run, close again and reopen after completion. Check the same response and branch, one request and one history entry for the answer.
3. At App level, select an already open Thread from a draft-bearing overview and exercise refusal and confirmation. Check Suggestion refusal, confirmed discard, close alone and late responses against the original Document. Restart with one missing Thread and verify the remaining assignments and empty drafts.
4. With connectivity disabled, navigate local history, edit drafts and close or reopen tabs. Assert zero network calls and local-only reads through the existing adapter. Exercise blocked send, title generation and resume through connectivity/capabilities, then server unavailable and reconnect. Verify recovery targets the intended Thread on explicit send and navigation causes no replay.

## Human review

Not pursued: the scope now allows only one Chat tab, so the proposed two-view decision and its review are no longer required.
