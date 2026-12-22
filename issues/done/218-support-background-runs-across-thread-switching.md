# Support Background Runs Across Thread Switching

## Parent

- [Assistant-UI-First Chat Runtime](PRD.md)

## Type

AFK

## What to build

Allow a chat response to continue in its own assistant-ui thread after the user switches sessions. Expose a clear generating status in session navigation and a standard per-thread cancel action; prevent message, error, persistence, and suggestion state from leaking across concurrent threads.

## Acceptance criteria

- [x] Users can switch sessions and create/open another session while a response is streaming; no old global streaming guard remains.
- [x] A background-generating session is visibly identified and its completion persists to that session only.
- [x] Cancelling a session run stops only that run and leaves every other session usable.
- [x] Concurrent thread events cannot display another thread's messages, errors, composer state, or suggestions in the active session.
- [x] Integration tests cover switching, background completion, per-thread cancellation, errors, reload after completion, and accessibility of status/cancel controls.

## Offline behavior

- [x] Completed background results remain available locally after connectivity is lost.
- [x] New background runs cannot start while the assistant capability is unavailable.
- [x] Network interruption is scoped to its originating thread and never makes a silent retry in another session.
- [x] Offline/unavailable and cancellation paths are tested with multiple thread contexts.

## Existing capabilities

- Inspected libraries and project abstractions: the current App component blocks thread changes during one global stream; assistant-ui's multi-thread runtime is designed to maintain thread-specific runtime state.
- Reusable APIs, components, or utilities: IndexedDB adapters, assistant-ui transcript/composer primitives, cancellation-capable server transport, session overview, capability gate, and chat runtime integration tests.
- Custom logic is necessary because: session-list presentation of a generating indicator is Writing IDE chrome; run lifecycle and cancellation should use documented assistant-ui runtime behavior.

## SDK documentation to follow

- Follow the [assistant-ui threads guide](https://www.assistant-ui.com/docs/runtimes/concepts/threads) for multi-thread/background-thread runtime behavior.
- Verify cancellation and runtime-state behavior in the [assistant-ui AI SDK v7 guide](https://www.assistant-ui.com/docs/runtimes/ai-sdk/v7) and the official [Vercel AI SDK documentation](https://ai-sdk.dev/docs).
- Do not recreate a global stream lock; prefer documented per-thread runtime state and actions.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

- [213 Persist Assistant-UI Threads in IndexedDB](213-persist-assistant-ui-threads-in-indexeddb.md)
- [214 Adopt Assistant-UI Chat Surface Standards](214-adopt-assistant-ui-chat-surface-standards.md)

## Labels

- needs-triage

## Implementation notes

- Removed App's global streaming lock from navigation and session lifecycle actions. Assistant-ui's multi-thread runtime keeps each visited run mounted, while the active transcript remains thread-scoped.
- Session navigation reads each mounted thread's `isRunning` state, shows an accessible **Generating** status, and exposes a per-session **Stop** action that invokes that thread's documented `cancelRun()` runtime action. Unvisited persisted sessions safely report no live run.
- Kept the existing IndexedDB history adapter and capability gate: completed results remain persisted per thread, and offline/unavailable sending remains blocked before a new run can start.

## Files changed

- `app/src/App.tsx`
- `app/src/components/ChatPanel.tsx`
- `app/src/styles/chat.css`
- `app/src/__tests__/App.chat-persistence.test.tsx`
- `app/src/__tests__/ChatPanel.test.tsx`

## Verification

- `npm.cmd run test` — passed on retry: 721 passed, 1 skipped, 9 todo. The initial full run had one unrelated intermittent failure in `App.test.tsx`'s tab-limit test (`9` tabs instead of `10`); its focused reproduction passed, and the complete retry passed.
- `npm.cmd run typecheck` — passed.

## Blockers or notes for next iteration

- None.
