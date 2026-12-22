# Prove Thread-Scoped AI SDK Error Recovery

## Parent

Follow-up to #218 Support Background Runs Across Thread Switching and #225 Use assistant-ui SDK Error State in Chat Panel.

## Type

AFK

## What to build

Prove through the real assistant-ui provider and a controllable transport that Chat Panel errors belong only to the active Thread. A writer sees a failed request in its Thread, sees that error clear or be replaced after a successful follow-up, and never sees a background Thread's failure after switching sessions.

## Acceptance criteria

- [ ] The existing Chat Panel error presentation continues to read `useAISDKError` inside the active assistant-ui provider boundary (currently `AssistantRuntimeBoundary`), not a forwarded App-level error field.
- [ ] A provider-backed integration test causes a transport failure in the active Thread and asserts the accessible error notice.
- [ ] The same Thread performs a successful follow-up and the obsolete failure is cleared or replaced according to the current assistant-ui runtime state.
- [ ] A second Thread can fail or continue in the background without exposing its error in the active Thread after a switch in either direction.
- [ ] Retire mock-only error tests that mutate a globally mocked `useAISDKError` value instead of exercising Thread-scoped runtime state; retain narrow rendering tests where a mock is still appropriate.
- [ ] Tests also prove normal offline/capability notices retain their established precedence over transport-error presentation.

## Offline behavior

- [ ] IndexedDB-backed history remains visible while the assistant service is unavailable.
- [ ] A capability-gated offline Composer starts no request merely to obtain an error.
- [ ] Tests distinguish local storage failure, offline capability, transport failure, recovery, and Thread switching without cross-Thread leakage.

## Existing capabilities

- Inspected libraries and project abstractions: `useAISDKError`, the active assistant-ui provider boundary (currently `AssistantRuntimeBoundary`), `AssistantChatTransport`, `useIdeChatRuntime`, `connectivity/capabilities`, `ChatStatusOverlay`, and provider-backed chat integration test helpers.
- Reusable APIs, components, or utilities: a controllable test transport, the active assistant-ui provider boundary, the existing accessible error-status presentation, and indexedDB test repositories.
- SDK references: [assistant-ui AI SDK v7](https://www.assistant-ui.com/docs/runtimes/ai-sdk/v7) and [assistant-ui Threads](https://www.assistant-ui.com/docs/runtimes/concepts/threads).
- Custom logic is not necessary for runtime error state: `useAISDKError` is the SDK authority; Writingi owns only status presentation and capability precedence.
- The behavior contract intentionally survives #241: tests must assert provider-scoped error isolation rather than the transitional boundary component or facade shape.

## Recommended LLM reasoning

- Model: gpt-5.6-terra
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- chat
- testing
- assistant-ui
