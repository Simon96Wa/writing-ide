## Parent

- [issues/done/064-suggestions-local-storage-persistence.md](../done/064-suggestions-local-storage-persistence.md)
- [issues/done/085-chat-uimessage-persistence-alignment.md](../done/085-chat-uimessage-persistence-alignment.md)

## What to build

Stop persisting the active suggestion batch in `localStorage`.

Instead, when a chat thread becomes active, derive the latest suggestion batch from that thread's persisted `UIMessage[]` history and restore it into the live suggestion state from there.

This issue is explicitly a cleanup-and-realignment slice. The old `localStorage` suggestion persistence was useful before thread persistence was established, but it is now duplicate state and should be removed completely rather than kept as a fallback.

## Priority

Medium

## Type

AFK

## Acceptance criteria

- [ ] Opening or reloading the app restores suggestion state from the active thread's persisted message history, not from a dedicated suggestion `localStorage` payload.
- [ ] Switching between threads restores the latest relevant suggestion batch for the newly active thread.
- [ ] If a thread has no suggestion-producing assistant message, the suggestion state is empty after switching to that thread.
- [ ] The restored batch is derived from the latest final `rewrite-suggestions` data part in the active thread, together with the correct source message and document identity.
- [ ] Existing stale-batch, discard-before-new-request, and discard-before-thread-switch behavior continues to work after the state is derived from thread history.
- [ ] Any user edits that are meant to remain part of the live open suggestion batch are either preserved through the thread-owned model or explicitly removed from product scope in this issue. No hidden dependence on the old storage path may remain.
- [ ] The dedicated suggestion `localStorage` key and its read/write/remove helpers are deleted.
- [ ] `suggestionStore.hydrateFromStorage()` or any equivalent storage-rehydrate path is removed.
- [ ] Tests are updated to assert thread-derived restoration and to assert that no suggestion-specific `localStorage` persistence remains.
- [ ] No fallback compatibility layer remains that silently reads the old suggestion-storage payload.

## Blocked by

- [issues/done/064-suggestions-local-storage-persistence.md](../done/064-suggestions-local-storage-persistence.md)
- [issues/done/085-chat-uimessage-persistence-alignment.md](../done/085-chat-uimessage-persistence-alignment.md)

## Context

The app now persists chat threads, including assistant messages with structured suggestion data parts. That means the current suggestion `localStorage` payload duplicates information that already exists in the thread model.

This duplication creates a few problems:

- suggestion state can drift away from the thread transcript
- restored suggestions are global even though chat is now thread-scoped
- there is extra migration and cleanup burden for a persistence path that should no longer own the source of truth

The desired architecture is:

- thread messages remain the persisted source of truth
- the active suggestion batch is reconstructed from the active thread
- the suggestion store becomes a live working state derived from thread data instead of a second persistence system

## Notes

- Treat this as a real deletion slice, not a soft migration. Remove the old persistence path fully.
- Be careful with the current `processedSuggestionMessagesRef` flow in `App.tsx`; it currently assumes suggestions may already have been hydrated separately and may need to be simplified once thread activation becomes the only restore path.
- If preserving edited suggestion text requires thread-level persistence beyond the current raw structured payload, make that decision explicit in this issue rather than quietly keeping `localStorage` as a side channel.
- Prefer one clear source of truth even if that means slightly narrowing what survives a reload.
