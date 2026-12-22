# Render Loading States During Chat Hydration

## Type

AFK

## What to build

Make Chat Panel hydration explicit for both the session overview and an opened persisted chat session. While assistant-ui loads the thread list, the persisted Chat Panel view selection, or the selected thread history, show an accessible loading state rather than a session or transcript empty state. On a thread switch, clear the prior thread's visible transcript immediately and show the requested session's loading placeholder until its history has settled, so messages never appear to belong to another chat.

Use assistant-ui's documented thread-list and thread-history loading state. Do not recreate loading detection with timers or duplicate message-history persistence outside the existing IndexedDB thread adapter.

## Acceptance criteria

- [ ] The Chat overview shows a loading placeholder while the remote thread list is loading and shows “No chat threads” only after that list has settled empty.
- [ ] A persisted detail view remains in a loading state until its controlled thread selection and history have settled; the transcript empty state is not shown beforehand.
- [ ] Switching from session A to persisted session B immediately stops rendering A's messages and renders B's loading placeholder until B's history settles; rapid successive switches cannot surface a stale session's transcript.
- [ ] The composer and thread actions remain safe while the active thread is hydrating: they cannot append to, cancel, or otherwise act on a stale or not-yet-ready session.
- [ ] The loading presentation is exposed with `aria-busy` and an announced status, honors reduced-motion preferences, and preserves the existing generating indicator and per-session cancel behavior for background runs.
- [ ] Chat integration and runtime-hook tests cover initial thread-list loading, restoring a persisted detail view, an empty settled overview, thread-switch races, unavailable IndexedDB data, and a background-generating session.

## Offline behavior

- [ ] Completed local chat threads and their selected view state remain readable after their IndexedDB hydration completes while offline or when the assistant capability is unavailable.
- [ ] Hydration uses the existing IndexedDB thread repository and makes no server request.
- [ ] Missing, deleted, malformed, or unavailable local thread records finish through the existing safe overview fallback without exposing another session's history or leaving the panel permanently loading.
- [ ] Offline and local-storage failure scenarios are covered by tests.

## Existing capabilities

- Inspected libraries and project abstractions: installed `@assistant-ui/react` and `@assistant-ui/ai-sdk` expose documented `isLoading` state for the remote thread list and active thread history; `useRemoteThreadListRuntime` already controls session selection.
- Reusable APIs, components, or utilities: `useIdeChatRuntime`, `createIndexedDbThreadAdapter`, `IndexedDbThreadRepository`, `ChatPanel`, `ThreadPrimitive`, `assistantRuntime.threads`, and the existing chat-persistence and runtime-hook tests.
- Custom logic is necessary because the app currently projects messages and thread summaries without forwarding the runtime hydration state to `ChatPanel`; a presentation-level guard is required to distinguish an unresolved history from an empty chat.

## SDK documentation to follow

- Follow the assistant-ui [threads guide](https://www.assistant-ui.com/docs/runtimes/concepts/threads) and [runtime-hooks reference](https://www.assistant-ui.com/docs/api-reference/hooks/runtimes) for controlled thread selection and loading state.
- Follow the assistant-ui [persistence-adapter reference](https://www.assistant-ui.com/docs/api-reference/adapters/persistence); do not duplicate message-history or branch-head persistence.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

- [#218 Support Background Runs Across Thread Switching](review/218-support-background-runs-across-thread-switching.md)
- [#220 Restore the Last Opened Chat Thread After Reload](review/220-restore-last-opened-chat-thread-after-reload.md)

## Labels

- needs-triage

## Implementation notes (2026-09-07)

- Forwarded assistant-ui's documented thread-list and active-thread `isLoading` state through `useIdeChatRuntime` to the Chat Panel.
- Added an explicit IndexedDB view-selection hydration state. The overview remains busy until that selection and the thread list settle; a persisted detail remains busy until the selected remote id is active and its history has settled.
- A thread selection now updates the controlled persisted selection before calling the asynchronous assistant-ui switch. This immediately suppresses the previous transcript, including during rapid successive selections.
- Added accessible loading placeholders (`role="status"`, `aria-live`, `aria-busy`) and a reduced-motion-safe visual indicator. Composer, message actions, and session actions are unavailable during hydration; background-session status and per-session cancellation remain available once the overview is settled.

## First-message regression fix (2026-09-08)

- Reproduced an empty `New chat` after sending the first overview prompt. With an empty session list, Assistant UI already owns a pristine new thread. Its documented store action treats another `switchToNewThread()` as a no-op, but the app wrapper waited only for `mainThreadId` to change, so its promise never resolved and the chained send never ran.
- The wrapper now resolves immediately when `mainThreadId` already equals `newThreadId`; otherwise it waits until Assistant UI reports the new thread as main. `sendMessage` also resolves the live provider client at invocation time so a callback retained across a structural switch cannot target the previous thread.
- Added real-runtime regression coverage proving that the first prompt appears, sends one request, and invokes the adapter initialization that creates the local session record.
- Evidence: [Assistant UI thread-list API](https://www.assistant-ui.com/docs/api-reference/context-providers/assistant-runtime-provider) and the installed `RemoteThreadList` implementation's existing-new-thread no-op contract.

## Files changed

- `app/src/App.tsx`
- `app/src/assistant-ui/chat-runtime.tsx`
- `app/src/components/ChatPanel.tsx`
- `app/src/styles/chat.css`
- `app/src/__tests__/App.chat-persistence.test.tsx`
- `app/src/assistant-ui/chat-runtime.hook.test.tsx`
- `app/src/__tests__/ChatPanel.test.tsx`

## Verification and blocker

- Passed: focused Chat Panel, chat-persistence, and runtime-hook Vitest suites; `npm run typecheck`.
- Investigated full `npm run test`: it fails in non-chat workspace/onboarding coverage, including `src/__tests__/App.test.tsx > preserves a custom panel layout while opening and closing onboarding` (Explorer is not active after opening the sample workspace) and Directory-picker tests unable to find `Open directory`. These do not exercise the ticket's hydration paths and overlap parallel changes that remove the retired thread-store test surface. No safe repair is available within this ticket.
