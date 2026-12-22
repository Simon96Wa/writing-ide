## What to build

Implement global chat threads backed by a dedicated `localStorage` thread store so users can create, switch, and restore multiple assistant conversations across reloads without tying threads to a specific document.

This slice should deliver the first production thread model end to end through the `assistant-ui` shell, while keeping persisted thread data limited to messages and lightweight metadata.

## Priority

High

## Type

AFK

## Acceptance criteria

- [ ] Users can create a new global chat thread without losing older conversations.
- [ ] Existing threads are listed in the chat UI and can be reopened.
- [ ] Thread messages and lightweight thread metadata persist locally in `localStorage` across reloads.
- [ ] The active thread is restored on reload when persisted data is available.
- [ ] Thread persistence is owned by a dedicated thread-store module rather than spread across UI state or chat transport code.
- [ ] Switching to another thread or creating a new thread is blocked with a clear UI message while an assistant response is still streaming.
- [ ] Open suggestions from a previous assistant response are not attached to the persisted thread model and are handled explicitly on thread switch and new-thread creation.
- [ ] Tests cover thread creation, switching, persistence, restore behavior, and suggestion/stream edge cases through the thread-store boundary and UI integration paths.

## Blocked by

- [issues/assistant_ui/065-app-settings-and-active-provider.md](065-app-settings-and-active-provider.md)

## Context

The concept now defines threads as global and local-first. This slice should establish that model cleanly, instead of embedding local-storage behavior directly inside the chat shell or transport code.

## Notes

- Use the existing `assistant-ui` shell and current chat runtime as the UI/runtime base for this slice.
- Use a dedicated thread-store module backed by `localStorage`.
- Persist thread messages plus lightweight metadata only.
- Suggested persisted thread shape for this MVP:
  - `id: string`
  - `title: string`
  - `createdAt: string`
  - `updatedAt: string`
  - `messages: UIMessage[]`
  - `activeDocumentId?: string | null`
  - `activeDocumentName?: string | null`
- Persist a top-level `activeThreadId` alongside the thread list.
- Derive the initial thread title automatically from the first user message. Use `New chat` as the fallback title for empty threads.
- `activeDocumentId` and `activeDocumentName` are optional lightweight metadata fields only. These fields reflect the active document at the time of the most recent user message in the thread. Do not persist document content, selected text, checked files, or other context snapshots in this MVP slice.
- Restore rule for reload:
  - Load the complete persisted thread list from `localStorage`.
  - Restore the persisted `activeThreadId` when it still points to a valid thread.
  - If the stored active thread is missing or invalid, open the most recently updated thread.
  - If no persisted threads exist, show the empty initial chat state.
- Stream switching rule for this MVP:
  - Do not support background streaming for inactive threads.
  - When the user tries to switch threads or create a new thread during an active response, the UI must block the action with a clear message.
- Suggestions rule for this MVP:
  - Open suggestions from an assistant response remain separate from the thread store.
  - Suggestions are not part of the persisted thread model in this slice.
  - When the user switches threads or creates a new thread while open suggestions exist, the current open suggestion group must be discarded or confirmed with the same safety pattern used for other destructive suggestion transitions.
  - Persisted suggestions may continue to use their existing separate storage for now.
- Explicitly out of scope for this slice:
  - Background streaming for inactive threads
  - Thread rename
  - Thread delete or archive
  - Search or filtering in thread history
  - Persisting full context snapshots per thread
