# Restore Documented Background Thread Runtime

## Parent

- [Assistant-UI-First Chat Runtime](PRD.md)

## Type

AFK

## What to build

Restore genuine assistant-ui background-thread behavior for the IndexedDB-backed chat. A writer must be able to switch away from a streaming session while that session remains mounted, continues its run, persists only to its own history, exposes its live generating state in the overview, and can be cancelled without affecting another session.

The installed `useRemoteThreadListRuntime` path currently does not forward the `backgroundThreads` option to the underlying `RemoteThreadList`; simply adding the option at the app call site is therefore insufficient. Select and document a supported compatible path before implementation: a verified dependency upgrade, an upstream-supported runtime host, or another documented assistant-ui integration. Do not patch `node_modules` or recreate per-thread streaming state in `App`.

## Acceptance criteria

- [x] The chosen assistant-ui version and runtime path are documented with the official API evidence that enables background threads; the decision is reviewed before implementation proceeds.
- [x] A session started with a response in progress stays mounted and continues after switching to another regular session.
- [x] The overview reflects the originating session's live generating state, and Stop invokes cancellation only on that session's run.
- [x] Completion, cancellation, and transport errors remain isolated to the originating thread's transcript, history, and visible status.
- [x] Title generation and IndexedDB history persistence continue to work for newly initialized and background sessions.
- [x] An integration test uses the actual selected runtime path, not a mocked `useRemoteThreadListRuntime`, to prove switching during a stream, independent completion, and per-thread cancellation.
- [x] Focused runtime, adapter, App, and Chat Panel tests plus typecheck, lint, build, and the full test suite pass.

## Offline behavior

- [x] Previously completed sessions remain readable from IndexedDB while the assistant service is unavailable.
- [x] Starting a new run remains gated by the central assistant capability boundary.
- [x] Switching, viewing session state, and cancelling an already-started local runtime make no silent retry or request in another thread.
- [x] Offline, cancellation, and server-unavailable paths are covered with more than one thread context.

## Existing capabilities

- Inspected libraries and project abstractions: `@assistant-ui/react` 0.15.17 exposes `RemoteThreadList` background-thread support, while the installed `useRemoteThreadListRuntime` wrapper does not forward that option; `useIdeChatRuntime` currently uses that wrapper.
- Reusable APIs, components, or utilities: `createIndexedDbThreadAdapter`, `RepositoryHistoryAdapter`, `assistantRuntime.threads`, `ChatPanel` generating/Stop controls, the assistant capability boundary, and the chat runtime/persistence test suites.
- Custom logic is necessary because Writing IDE owns its IndexedDB repository and generating-status presentation. Run ownership, mounted-thread lifetime, and cancellation must remain assistant-ui runtime behavior.

## SDK documentation to follow

- Follow the assistant-ui [threads guide](https://www.assistant-ui.com/docs/runtimes/concepts/threads) for custom remote thread lists and background-thread behavior.
- Follow the assistant-ui [runtime-hooks reference](https://www.assistant-ui.com/docs/api-reference/hooks/runtimes) and persistence-adapter reference before selecting the replacement path.
- Verify exact package-version compatibility in the official assistant-ui release material before changing dependencies.

## Approved runtime decision

- Keep the installed `@assistant-ui/react` version `0.15.17`; no dependency upgrade is required for this issue.
- Replace the `useRemoteThreadListRuntime` path with the direct, documented `RemoteThreadList` integration and configure `backgroundThreads: true` there.
- This is supported by the installed package's `RemoteThreadListProps` API and its background-thread coverage. It keeps visited thread bodies mounted, exposes their individual `isRunning` state, and retains automatic title generation.
- Continue using the existing IndexedDB-backed `RemoteThreadListAdapter`. Do not patch `node_modules` or recreate thread streaming state in `App`.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None - the runtime strategy has been reviewed and implementation can start.

## Labels

- ready-for-review

## Implementation

- Replaced `useRemoteThreadListRuntime` with a direct assistant-ui client host using `RemoteThreadList` and `backgroundThreads: true`; each keyed session owns an assistant-ui AI SDK runtime and the existing IndexedDB adapter remains unchanged in behavior.
- Kept `@assistant-ui/react` at `0.15.17`, did not patch dependencies, and retained the central assistant capability boundary in `App`.
- Added a real runtime integration test that starts one stream, switches away, completes a second stream independently, and cancels only the first stream. The existing adapter, App persistence, and Chat Panel suites cover title/history persistence, generating overview state, error presentation, and unavailable-service gating.
- Preserved the requested New Chat composer focus through initial asynchronous hydration, and named the adapter callback as a React hook so the full lint check succeeds.

## Files changed

- `app/src/assistant-ui/chat-runtime.tsx`
- `app/src/assistant-ui/chat-runtime.hook.test.tsx`
- `app/src/assistant-ui/chat-runtime.background.integration.test.tsx`
- `app/src/assistant-ui/indexeddb-thread-adapter.tsx`
- `app/src/App.tsx`
- `app/src/components/ChatPanel.tsx`
- `app/src/__tests__/App.test.tsx`

## Verification

- `npm.cmd test -- --run src/assistant-ui/chat-runtime.hook.test.tsx src/assistant-ui/chat-runtime.background.integration.test.tsx src/__tests__/App.chat-persistence.test.tsx src/assistant-ui/indexeddb-thread-adapter.test.ts src/__tests__/ChatPanel.test.tsx`
- `npm.cmd run typecheck`
- `npm.cmd run lint`
- `npm.cmd run build`
- `npm.cmd test`

## Notes for review

- The project lint command still reports pre-existing warnings, but no errors.
- No blockers remain.

## Loading regression review (2026-09-08)

- Reproduced the #222 endless overview spinner with the real runtime, `AssistantRuntimeBoundary`, and React `StrictMode` together. The adapter reported `settled`, while the provider still reported `isThreadListLoading: true`. The previous tests covered Strict Mode and the provider separately and missed this combination.
- Root cause: `useIdeChatRuntime` called `host.handle.destroy()` from effect cleanup. Strict Mode replays cleanup while preserving the host. In installed `@assistant-ui/store` 0.3.12, `destroy()` permanently disables handle subscriptions, so the provider cannot reconnect after replay.
- Removed permanent destruction from React cleanup. The existing `useSyncExternalStore` subscriptions now own the handle's lifetime; releasing the last subscription lets assistant-ui soft-unmount its scopes. Kept the documented `RemoteThreadList`, `backgroundThreads: true`, keyed thread factory, and `unstable_useAdapters` integration.
- Updated the deprecated `AuiProvider value` form to documented `extends` plus `AuiConfig({})`.
- Regression coverage includes the formerly failing provider/Strict Mode combination and a new App integration suite using the real ChatPanel, runtime/provider, and IndexedDB repository: empty and saved session lists both settle with and without an API key while the service is unavailable.
- Evidence: installed `@assistant-ui/store/src/createAssistantClient.ts` lifecycle contract; [assistant-ui subscriber-owned lifecycle](https://www.assistant-ui.com/tap/docs/tap/outside-react); [provider API](https://www.assistant-ui.com/tap/docs/store/api-reference); [React Strict Mode effect replay](https://react.dev/reference/react/StrictMode).
