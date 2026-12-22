# Decide the Supported assistant-ui Background-Thread Runtime Boundary

## Parent

Follow-up to #212 Assistant-UI-First Chat Runtime and #223 Restore Documented Background Thread Runtime.

## Type

HITL (decision supplied)

## What to build

Make and record one supportable decision for running IndexedDB-backed assistant-ui Threads in the background. The decision must choose a public, versioned assistant-ui route: a compatible package upgrade, an upstream API contribution, or a deliberately small compatibility shim. It must define the removal path for the current App-facing runtime facade and state the disposition of #235, whose custom session menu would otherwise preserve the retiring UI architecture.

## Preferred decision direction

Prefer an upgrade to a compatible assistant-ui package line, provided its **public, versioned APIs** express the complete required integration: `RemoteThreadList`, the existing custom IndexedDB adapter, `backgroundThreads`, controlled Thread selection, and an AI SDK v7 runtime. The upgrade must let `App` and `ChatPanel` depend on supported assistant-ui surfaces rather than recreate Thread or Thread-list runtime behavior.

If the verified package line cannot express that integration publicly, prefer an upstream API contribution. Use an isolated compatibility shim only as the final fallback, confined to one documented module with contract coverage; it must not become another App-facing runtime facade.

## Acceptance criteria

- [x] The exact installed and candidate assistant-ui versions are checked against the official API documentation and changelog for `RemoteThreadList`, `backgroundThreads`, custom thread adapters, and AI SDK v7 runtimes.
- [x] A short ADR or equivalent decision record selects one route: upgrade, upstream contribution, or isolated compatibility shim; it documents the compatibility, maintenance, and migration consequences.
- [x] The approved public boundary preserves local IndexedDB persistence, controlled thread selection, independent background runs, and the app-owned chat request contract from ADR 0002.
- [x] The decision inventories every current internal dependency (`@assistant-ui/core/store/internal`, `__internal_*`, and the custom runtime facade) and defines whether it is removed or isolated by the implementation follow-up.
- [x] The decision explicitly records whether #235 is superseded by the standard thread-list implementation or is re-scoped to compose its overflow UI through assistant-ui primitives.
- [x] The selected route has a small executable spike or contract test demonstrating a generating thread continues after switching to another Thread.

## Offline behavior

- [x] Persisted Threads and their visible history remain readable from IndexedDB with no server connection.
- [x] New sends, title generation, and resume paths continue to use `connectivity/capabilities`; the decision adds no silent request or cloud persistence.
- [x] The spike covers unavailable assistant capability without changing or deleting local chat data.

## Existing capabilities

- Inspected libraries and project abstractions: `RemoteThreadList` publicly supports keyed thread resources and `backgroundThreads`; the installed `useRemoteThreadListRuntime` wrapper does not forward that option. `useIdeChatRuntime` currently bridges this gap with a custom host and internal store APIs.
- Reusable APIs, components, or utilities: `RemoteThreadList`, `withKey`, `AssistantChatTransport`, `useAISDKRuntime`, `createIndexedDbThreadAdapter`, `AssistantRuntimeBoundary`, and the provider-backed background-thread integration test.
- SDK references: [assistant-ui AI SDK v7](https://www.assistant-ui.com/docs/runtimes/ai-sdk/v7), [assistant-ui Threads](https://www.assistant-ui.com/docs/runtimes/concepts/threads), and [assistant-ui custom persistence](https://www.assistant-ui.com/docs/integrations/persistence/custom-adapter).
- Custom logic is necessary only if the approved package line still cannot express custom IndexedDB-backed `backgroundThreads` through a public API. Any such logic must be isolated behind one documented compatibility boundary rather than exposed to `App` or `ChatPanel`.

## Recommended LLM reasoning

- Model: gpt-6-astra
- Reasoning effort: xhigh

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- chat
- architecture
- assistant-ui

## Decision and implementation notes

- Recorded ADR 0014. The checked upgrade candidate (`@assistant-ui/react` 0.15.18 with `@assistant-ui/ai-sdk` 0.0.4) does not yet expose the complete public boundary: `RemoteThreadList` has custom adapters, controlled selection, and `backgroundThreads`, while `AISDKThreads` owns the supported AI SDK v7 orchestration but accepts only cloud or in-memory Thread lists.
- Selected an upstream assistant-ui contribution that lets `AISDKThreads` accept the existing custom `RemoteThreadListAdapter`, followed by an upgrade to its released package line. A single isolated compatibility module remains the documented fallback if upstream declines the API.
- Froze the current bridge as transitional code and inventoried its removal: `@assistant-ui/core/store/internal` `ThreadClient`, both `__internal_*` calls, `IdeChatRuntimeHost`, `activeThreadRuntimes`, `waitForThreadSwitch`, the hand-built runtime facade, and its custom `AssistantRuntimeBoundary` client extension.
- Preserved IndexedDB as the local Thread/history authority, controlled Thread selection, independent background runs, ADR 0002 request preparation, and `connectivity/capabilities` gating.
- Treated the existing provider-backed background integration test as the executable migration contract. Existing offline ChatPanel and App coverage proves persisted chat remains visible while sends make no request when assistant capability is unavailable.
- Superseded #235 as an architectural path. #237 retains its compact overflow behavior through assistant-ui's thread-item primitives and removes the custom session-list menu lifecycle.

## Files changed

- `docs/adr/0014-assistant-ui-owns-background-thread-orchestration.md`
- `issues/236-decide-supported-background-thread-runtime-boundary.md` (moved to `issues/review/` on completion)

## Verification

- `npm.cmd test -- --run src/assistant-ui/chat-runtime.background.integration.test.tsx src/__tests__/ChatPanel.test.tsx -t "keeps a switched-away stream mounted|keeps persisted chat visible"`
- `npm.cmd test`
- `npm.cmd run typecheck`

## Notes for next iteration

- Submit or track the upstream `AISDKThreads` custom-adapter API before #241 removes the bridge.
- Upgrade the coherent assistant-ui package set only after that public API is released, then rerun the migration contract before deleting the transitional facade.
