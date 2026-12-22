## What to build

Extend the chat panel session overview so users can permanently delete chat sessions directly from the overview list.

This slice should make session management practical once many threads exist, while keeping the current overview/detail navigation and local-first thread store intact.

## Priority

High

## Type

AFK

## Blocked by

- [issues/done/078-vscode-style-chat-thread-overview-and-navigation.md](done/078-vscode-style-chat-thread-overview-and-navigation.md)

## Acceptance criteria

- [x] Each session tile in the chat overview shows a delete icon on the right edge aligned with the session title row.
- [x] Clicking the delete icon does not delete immediately. Instead, the tile enters an inline delete-confirmation state.
- [x] In the inline confirmation state, the delete icon shifts slightly left and a `Delete` CTA appears to its right within the same tile.
- [x] `Delete` permanently removes the session and its messages from the local thread store.
- [x] The inline `Delete` CTA is the only action that performs the actual deletion.
- [x] Only one session tile can be in the inline delete-confirmation state at a time.
- [x] Clicking outside the tile, pressing `Esc`, or opening confirmation on another tile exits the previous confirmation state without deleting.
- [x] If the currently open session is deleted, the chat panel transitions to a safe fallback state.
- [x] Session ordering in the overview remains stable and predictable after deletion.
- [x] The existing new-session flow, session opening, and composer behavior continue to work unchanged for non-targeted sessions.
- [x] Tests cover deleting, confirmation behavior, and active-session edge cases.

## Context

The chat panel now has a proper session overview, but once many sessions accumulate there is no cleanup path. Users need a deliberate way to remove sessions permanently when they are no longer needed.

This should build on the existing global thread model rather than introducing a second storage path.

## Notes

- Keep delete as a hard removal from persisted local storage.
- Use an inline per-session action inside the tile rather than a modal confirmation dialog.
- The intended interaction pattern for this slice:
  - default state: only a delete icon is visible on the right side of the title row
  - first click: activates a local confirm state for that tile
  - confirm state: the icon shifts slightly left and reveals a `Delete` button on the far right
  - second click on `Delete`: permanently removes the session
- Keep the confirmation reveal visually stable so the overview list does not noticeably jump or reflow.
- Decide explicitly how active-session fallback works after deletion. Default recommendation:
  - deleting the active session opens the overview with no active thread selected
- Preserve existing safeguards around in-flight assistant responses. If delete is not safe during streaming, block it with a clear message or disable the confirm action.
- Do not trigger confirmation on hover alone. The two-step delete flow should require explicit clicks.

## Out of scope

- Thread rename
- Cross-device or server-backed session persistence
- Session archive or restore
- Bulk delete actions
- Search, tagging, or advanced session organization

## Dependencies

- [issues/done/066-global-chat-threads-with-local-thread-store.md](done/066-global-chat-threads-with-local-thread-store.md)
- [issues/done/078-vscode-style-chat-thread-overview-and-navigation.md](done/078-vscode-style-chat-thread-overview-and-navigation.md)

## What was done

- Added inline delete controls to chat overview tiles with a two-step confirm flow inside the tile.
- Wired session deletion through `App` into the dedicated thread store so deleted sessions are removed from persisted local storage.
- Added active-thread fallback behavior so deleting the currently open session returns the panel to the overview while the store falls back to a remaining thread or a fresh empty thread.
- Covered the behavior with focused UI, app-integration, and thread-store tests.

## Key decisions

- Kept deletion inline in the tile instead of opening a modal so the overview stays fast and IDE-like.
- Allowed only one tile at a time in confirm mode and closed that mode on outside click or `Escape`.
- Blocked deletion while a response is actively running by surfacing a thread action status message instead of allowing an unsafe destructive transition.
- Preserved the existing invariant that the thread store always has a valid active thread by creating a fresh empty thread when the last remaining thread is deleted.

## Files changed

- `app/src/components/ChatPanel.tsx`
- `app/src/styles/chat.css`
- `app/src/App.tsx`
- `app/src/assistant-ui/thread-store.ts`
- `app/src/__tests__/ChatPanel.test.tsx`
- `app/src/__tests__/App.test.tsx`
- `app/src/assistant-ui/thread-store.test.ts`

## Verification

- `npm.cmd run test -- --run src/__tests__/ChatPanel.test.tsx`
- `npm.cmd run test -- --run src/assistant-ui/thread-store.test.ts`
- `npm.cmd run test -- --run src/__tests__/App.test.tsx -t "deletes a thread from the overview after the inline confirmation step|returns to the overview when deleting the active thread"`
- `npm.cmd run typecheck`

## Notes for next iteration

- The full `npm.cmd run test` suite still has an unrelated pre-existing failure in `src/__tests__/App.test.tsx` for `does not hydrate obsolete nested assistant settings into the flat dialog model`.
