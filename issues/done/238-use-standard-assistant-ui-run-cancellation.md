# Use Standard assistant-ui Run Cancellation

## Parent

Follow-up to #212 Assistant-UI-First Chat Runtime, #214 Adopt assistant-ui Chat Surface Standards, and #218 Support Background Runs Across Thread Switching.

## Type

AFK

## What to build

Make the Chat Panel's visible stop control use assistant-ui's standard Composer cancellation primitive. Cancelling affects only the running Thread, preserves a partial assistant answer, and restores an unanswered text-only user prompt to the Composer through the runtime's documented cancellation behavior.

## Acceptance criteria

- [ ] The visible running-state stop control composes `ComposerPrimitive.Cancel` and retains the existing Writingi styling and accessible label.
- [ ] Cancelling a running Thread stops only that Thread; a switched-away background run remains independent and is unaffected.
- [ ] An unanswered text-only user prompt returns to the Composer and is removed from the visible Thread; a partially streamed assistant response remains visible.
- [ ] Delete `ChatRunCancel`, its polling/retry loop, direct `useAui` message inspection, manual message deletion, and native DOM composer-input reset code.
- [ ] Replace unit tests that encode the retired implementation details with provider-backed tests for the observable cancel outcomes, including a background Thread.
- [ ] No user-visible cancellation behavior depends on private `__internal_*` APIs or a manually duplicated runtime snapshot.

## Offline behavior

- [ ] Cancelling an already-started local run remains available even if connectivity drops after it started.
- [ ] The change starts no retry, reconnect, cache, or extra network request.
- [ ] Offline and cancellation tests prove the affected Thread's persisted history remains readable.

## Existing capabilities

- Inspected libraries and project abstractions: `ComposerPrimitive.Cancel`, the assistant-ui external-store Thread runtime's `cancelRun`, `AssistantChatTransport`, and the provider-backed background Thread test.
- Reusable APIs, components, or utilities: `ComposerPrimitive.Cancel`, `ThreadPrimitive.If`, the runtime's per-Thread cancellation capability, and existing Chat Panel stop-control styling.
- SDK references: [assistant-ui ComposerPrimitive](https://www.assistant-ui.com/docs/api-reference/primitives/composer) and [assistant-ui AI SDK v7](https://www.assistant-ui.com/docs/runtimes/ai-sdk/v7).
- Custom logic is not necessary: assistant-ui owns the cancellation, draft restoration, optimistic-message cleanup, and capability/disabled behavior.

## Recommended LLM reasoning

- Model: gpt-5.6-terra
- Reasoning effort: medium

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- chat
- assistant-ui
- testing
