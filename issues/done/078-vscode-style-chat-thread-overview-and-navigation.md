## What to build

Refine the global chat thread UI so it more closely follows the Visual Studio Code chat navigation pattern.

Instead of showing the current lightweight thread pill strip as the primary navigation, the chat panel should support two modes:

- a thread detail view for the active chat
- a persisted thread overview page with a chronological chat list

This slice should make thread navigation feel more structured and familiar while keeping the existing composer behavior intact.

## Priority

High

## Type

AFK

## Blocked by

- [issues/assistant_ui/066-global-chat-threads-with-local-thread-store.md](066-global-chat-threads-with-local-thread-store.md)

## Acceptance criteria

- [x] In thread detail view, the header area directly under `Chat` shows a back icon followed by the current thread title.
- [x] In thread detail view, the header area under the existing `Raw` control shows a new-chat icon on the top right.
- [x] Both icons expose hover text/tooltips: `Back` and `New Chat`.
- [x] Clicking the back icon opens a dedicated thread overview page inside the chat panel.
- [x] The thread overview page shows all chat threads in a tile list sorted by `updatedAt` descending.
- [x] Each thread tile shows the thread title on the first line and the creation date on the second line.
- [x] The overview page also shows the new-chat icon in the top right with the `New Chat` hover text.
- [x] The existing chat composer remains visible and unchanged on the overview page.
- [x] Sending a message from the overview page creates a new thread and opens it as the active thread detail view.
- [x] The current chat navigation mode is persisted locally, so a reload returns the user to the overview page when it was the last active chat view.
- [x] Tests cover navigation between detail and overview views, chronological thread ordering, new-thread creation from both entry points, and persisted restore of the overview page.

## Context

Global chat threads now exist, but the current UI still behaves like a lightweight thread switcher. The next iteration should feel closer to a structured IDE chat experience, with a dedicated overview page and a clearer distinction between browsing chats and being inside one chat.

This slice is specifically about navigation and presentation, not about changing the underlying thread data model.

## Notes

- Preserve the existing thread store and message persistence model from issue `066`.
- The current inline thread pill strip should be replaced or clearly subordinated to the new overview/detail navigation model.
- Suggested chat navigation state for this slice:
  - `mode: 'overview' | 'thread'`
  - `activeThreadId: string | null`
- Persist the navigation mode separately from thread data so the user can reload back into the overview page.
- The overview page is rendered inside the chat panel body, not as a separate app route.
- The overview tile list should be ordered by most recently updated thread first.
- The tile subtitle should render the thread `createdAt` date in a stable user-facing format.
- Clicking a thread tile opens that thread in detail view.
- Clicking `New Chat` from either the detail header or overview header should create a new thread and open it in detail view.
- Sending a message while already in thread detail view should continue using the active thread as today.
- Sending a message while in overview mode should create a fresh thread first, then send the message into that new thread.
- Keep the current composer layout and behavior visually intact unless a small adaptation is necessary for the overview page.
- Keep the existing `Raw` toggle available in thread detail view.
- Decide explicitly whether `Raw` should also be visible in overview mode. Default recommendation for this slice: keep `Raw` only in thread detail view.

## Out of scope

- Thread rename
- Thread delete or archive
- Search or filtering in the chat overview
- Server-backed thread navigation
- Major composer redesign
- Suggestion-store redesign beyond what is needed for compatibility with the new overview/detail navigation

## What was done

- Added a persisted chat navigation mode in `App` so the panel restores either overview or thread detail independently from thread data.
- Replaced the inline thread pill switcher with a VS Code-style split between thread detail and an in-panel overview tile list.
- Kept the composer visible in overview mode and wired overview sends through a fresh-thread creation path before the active detail view opens.

## Key decisions

- Kept `Raw` available only in thread detail view, matching the issue recommendation.
- Sorted overview tiles by `updatedAt` descending in `App`, while rendering a stable `createdAt` subtitle in the panel.
- Preserved thread persistence in the existing thread store and stored navigation mode separately under its own local key.

## Files changed

- `app/src/App.tsx`
- `app/src/components/ChatPanel.tsx`
- `app/src/styles/chat.css`
- `app/src/assistant-ui/chat-navigation.ts`
- `app/src/__tests__/App.test.tsx`
- `app/src/__tests__/ChatPanel.test.tsx`
- `app/src/assistant-ui/chat-runtime.hook.test.tsx`

## Verification

- `npm.cmd run test`
- `npm.cmd run typecheck`

## Notes for next iteration

- The overview-send path is covered through the chat panel handoff plus app-level thread-opening behavior; deeper transport-level send assertions can be extended later if the runtime test seam is expanded.
