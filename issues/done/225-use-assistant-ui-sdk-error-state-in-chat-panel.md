# Use Assistant-UI SDK Error State in Chat Panel

## Parent

- [Assistant-UI-First Chat Runtime](PRD.md)

## Type

AFK

## What to build

Replace the obsolete app-level chat error bridge with assistant-ui's AI SDK error state inside the runtime provider. The current `useIdeChatRuntime` return value hard-codes `error: null`, while `App` and `ChatPanel` still pass and render that dead prop chain.

Render the active thread's transport error through the installed `useAISDKError()` hook (or an equally documented thread-scoped assistant-ui mechanism), retain the existing accessible status presentation, and remove the redundant prop, destructuring, and test-mock surface. Do not introduce global error state that could display a background session's error in another thread.

## Acceptance criteria

- [ ] `useIdeChatRuntime` no longer returns a permanently null `error` field.
- [ ] `App` no longer forwards a chat error prop solely from that runtime wrapper.
- [ ] `ChatPanel` obtains the active assistant-ui AI SDK error within `AssistantRuntimeBoundary` and exposes it through the existing accessible status UI.
- [ ] A failed active-thread request displays a clear error, while a successful subsequent request clears or replaces it according to assistant-ui's runtime state.
- [ ] Switching sessions never shows a background or prior session's error in the active session.
- [ ] Existing capability-gate, offline, cancellation, and structured-suggestion notices retain their current presentation and precedence.
- [ ] Chat Panel and App integration tests cover an active transport failure, recovery, and thread-switch error isolation.

## Offline behavior

- [ ] Persisted messages remain readable offline even when the active runtime reports no available assistant service.
- [ ] Offline/unavailable send blocking continues to use the central capability boundary and does not make a request merely to obtain an error.
- [ ] A local runtime or storage failure is presented only in its affected active session and does not trigger retries in another session.
- [ ] Offline, cancellation, and recovery behavior are covered by tests.

## Existing capabilities

- Inspected libraries and project abstractions: the installed `@assistant-ui/ai-sdk` package exports `useAISDKError()`, which reads the current AI SDK runtime error; `AssistantRuntimeBoundary` already wraps `ChatPanel`.
- Reusable APIs, components, or utilities: `AssistantRuntimeBoundary`, `ChatPanel` status entries, `useIdeChatRuntime`, the assistant availability boundary, and Chat Panel/App persistence tests.
- Custom logic is necessary only for the Writing IDE's status placement and wording. Error ownership and thread scoping remain with assistant-ui.

## SDK documentation to follow

- Follow the assistant-ui [AI SDK v7 guide](https://www.assistant-ui.com/docs/runtimes/ai-sdk/v7) for the high-level runtime path.
- Verify the installed package's `useAISDKError()` contract and active-thread scoping before composing it into the panel.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Labels

- needs-triage

## Implementation notes (2026-09-07)

- Replaced the dead app-level chat error bridge with `useAISDKError()` in `ChatPanel`, which is rendered inside `AssistantRuntimeBoundary`. The SDK hook therefore reads the currently active assistant-ui thread runtime instead of retaining or sharing an application-level error.
- Removed the permanently-null `error` return field from `useIdeChatRuntime`, along with App destructuring/forwarding and the corresponding ChatPanel/App test mock props.
- Added Chat Panel coverage for displaying an active transport error, clearing it after the SDK reports recovery, and dropping a former thread's error when the active runtime changes. Existing offline, cancellation, warning, and suggestion-notice tests remain green.

### Files changed

- `app/src/assistant-ui/chat-runtime.tsx`
- `app/src/App.tsx`
- `app/src/components/ChatPanel.tsx`
- `app/src/__tests__/ChatPanel.test.tsx`
- `app/src/__tests__/App.chat-persistence.test.tsx`

### Verification and blocker

- Passed: `npm.cmd run typecheck`
- Passed: `npm.cmd run test -- --run src/__tests__/ChatPanel.test.tsx` (42 tests)
- Blocked: the required full `npm.cmd run test` suite fails on `src/__tests__/App.test.tsx > App > preserves a custom panel layout while opening and closing onboarding`. Reproduced with `npm.cmd run test -- --run src/__tests__/App.test.tsx -t "preserves a custom panel layout while opening and closing onboarding"`; it expects the Explorer menu button to be active at `App.test.tsx:1329`, but the rendered active panel is Chat. This is outside the chat error propagation path changed by this issue and requires resolving the concurrent panel-layout/onboarding regression before the ticket can move to review.
