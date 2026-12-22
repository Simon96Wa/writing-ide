## What to build

Change the `New chat` flow so clicking the plus icon opens the empty chat overview state with the composer focused, instead of immediately creating a persisted thread.

The actual chat thread should only be created once the user sends the first message, preserving the current behavior that a real conversation starts with the first submitted prompt.

## Priority

Medium

## Type

AFK

## Blocked by

- [issues/assistant_ui/066-global-chat-threads-with-local-thread-store.md](066-global-chat-threads-with-local-thread-store.md)

## Acceptance criteria

- [ ] Clicking the plus icon navigates to the empty chat overview or draft state instead of immediately persisting a new thread.
- [ ] The composer is focused automatically after entering that state so the user can start typing right away.
- [ ] Sending the first message from that state creates a new thread automatically through the existing chat send flow.
- [ ] Leaving and re-entering the draft state without sending does not create orphaned empty threads.
- [ ] Existing behavior for sending messages inside already-created threads continues to work unchanged.
- [ ] Tests cover entering the new-chat draft state, composer autofocus, and thread creation on first send.

## Context

The current plus action appears to create a fresh thread too early. That makes the UI state feel heavier than necessary and can leave behind empty chats that never became real conversations.

This slice should align the interaction with a lighter draft model: entering a new chat prepares the UI for a message, while persistence begins only when the user actually sends one.

## Notes

- Treat the empty overview state as a draft UI state, not as a persisted thread record.
- Reuse the current first-message thread creation behavior where possible instead of introducing a separate creation path.
- The overview state should still feel like a new chat entry point, not like returning to an old thread.
