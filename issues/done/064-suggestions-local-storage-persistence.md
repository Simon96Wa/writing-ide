## Parent

[ADR 0003: Safe anchored rewrite suggestions](../../docs/adr/0003-safe-anchored-rewrite-suggestions.md)

## What to build

Persist the currently open suggestion batch in `localStorage` and restore it on reload.

Only one suggestion batch may exist at a time. If a new rewrite would create fresh suggestions while an older open batch is still present in memory or restored from storage, the user must first confirm whether the old suggestions should be discarded.

Accepting or rejecting suggestions must immediately update the persisted batch so storage always mirrors the currently open suggestion state.

## Acceptance criteria

- [x] The active open suggestion batch is saved to `localStorage`.
- [x] Reloading the app restores the last open suggestion batch from `localStorage` into the suggestion store.
- [x] Only one batch is persisted at a time; writing a new batch replaces the old stored batch entirely.
- [x] Accepting a single suggestion updates the persisted batch so the accepted item is removed from storage.
- [x] Rejecting a single suggestion updates the persisted batch so the rejected item is removed from storage.
- [x] `Accept all` clears the persisted suggestion batch completely.
- [x] `Reject all` clears the persisted suggestion batch completely.
- [x] If the last remaining suggestion of the active batch is accepted, rejected, or discarded as stale, the persisted batch is removed from storage.
- [x] If the user triggers a new rewrite while an open suggestion batch still exists, the app asks whether the old suggestions should be discarded before the new rewrite proceeds.
- [x] That warning explicitly names the document that still has open suggestions.
- [x] Choosing "No" keeps the current suggestions unchanged and aborts the new rewrite trigger.
- [x] Choosing "Yes" discards the current suggestions, clears the stored batch, and then allows the new rewrite flow to continue.
- [x] Restored suggestions still behave like normal live suggestions: inline rendering, accept/reject actions, warnings, and stale handling continue to work.
- [x] Tests cover persistence, restore, batch replacement, and the confirm-before-discard flow.

## Why this matters

- Users should not lose open AI rewrite suggestions on reload.
- A single persisted batch keeps the mental model simple and matches the current one-batch suggestion workflow.
- A confirm step prevents accidental destruction of review work when a user asks for fresh suggestions too early.
- Naming the affected document makes the warning easier to understand when several tabs or files were touched recently.

## Implementation Notes

- Scope persistence to suggestion data and suggestion-batch metadata only. Do not persist unrelated editor plugin internals or DOM-derived range state.
- Persist the minimum state needed to restore the batch cleanly, likely the suggestion list plus batch-level metadata such as `activeSourceMessageId` and `staleSourceMessageIds` if still required by the chat UI.
- Persist or otherwise recover enough document identity to show a warning like "In `chapter-1.md` gibt es noch offene Vorschlaege. Verwerfen und neue erstellen?" before replacing the batch.
- Use a dedicated storage key owned by the suggestion subsystem.
- Restore persisted suggestions during app startup before the editor and chat subscribe to the store, or otherwise ensure the first render sees consistent suggestion state.
- Keep the "one batch only" rule explicit in the persistence layer: saving a new batch should overwrite the previous payload rather than merge.
- The discard confirmation can be implemented with a simple blocking confirm interaction first. The exact copy can be refined, but it should clearly communicate that old suggestions will be thrown away.
- The confirm check should run before a new rewrite request is allowed to replace the current batch, not after the new assistant response arrives.
- If persisted suggestions can no longer be anchored after reload because the document changed, follow the existing stale/discard behavior and clear storage accordingly.

## Dependencies

- [issues/done/005-stale-retrigger-warnings.md](005-stale-retrigger-warnings.md)
- [issues/done/007-editable-suggestion-ranges.md](007-editable-suggestion-ranges.md)
- [issues/done/050-assistant-ui-transcript-suggestions-adapter.md](050-assistant-ui-transcript-suggestions-adapter.md)

## Related

- [issues/archive/008-chat-history-persistence-load-more.md](../archive/008-chat-history-persistence-load-more.md)

## Implementation Summary

- Added a dedicated suggestion-batch persistence layer inside the suggestion store with a single owned `localStorage` key.
- Persisted batch metadata now includes the originating assistant message plus document identity so the discard warning can name the affected file.
- App startup hydrates the store before the first render, and assistant suggestion parsing now carries forward the active-file identity from the originating user message context.
- New rewrite attempts are guarded by a confirm flow that discards the old batch only after explicit approval.

## Key Decisions

- Kept persistence inside `app/src/suggestions/store.ts` so accept/reject/discard flows automatically keep storage in sync without duplicating logic in UI components.
- Restored only batch data and batch-level metadata; transient UI warning state is recomputed at runtime instead of being persisted.
- Used a small pure helper in `App.tsx` for the rewrite-discard decision so the confirm behavior can be tested directly without depending on assistant runtime internals.

## Files Changed

- `app/src/suggestions/store.ts`
- `app/src/suggestions/rewrite-intent.ts`
- `app/src/App.tsx`
- `app/src/components/ChatPanel.tsx`
- `app/src/__tests__/suggestions.test.ts`
- `app/src/__tests__/ChatPanel.test.tsx`
- `app/src/__tests__/App.test.tsx`
- `issues/done/064-suggestions-local-storage-persistence.md`

## Notes

- The chat composer guard is synchronous on purpose because the first implementation uses a blocking `window.confirm`, matching the issue scope.
- No blockers remain for this issue after `npm run test` and `npm run typecheck`.

