## Parent

- [issues/done/083-ai-sdk-native-chat-server-stream.md](../done/083-ai-sdk-native-chat-server-stream.md)
- [issues/done/084-structured-suggestions-without-tag-parsing.md](../done/084-structured-suggestions-without-tag-parsing.md)

## What to build

Align chat persistence and thread state fully with the AI SDK `UIMessage` lifecycle so message storage, completion handling, and transcript restoration use one consistent source of truth.

## Priority

Medium

## Type

AFK

## Acceptance criteria

- [x] Persisted chat history is based on finished `UIMessage[]` rather than raw final text extraction.
- [x] `onFinish` or the equivalent finished-message seam is the primary persistence hook for chat threads.
- [x] Any metadata needed for thread titles, document context, and suggestion association survives persistence and reload.
- [x] Thread restore behavior remains stable across reloads and thread switches.
- [x] Tests cover the new persistence seam explicitly.
- [x] Older persistence shortcuts that only store terminal text or duplicate the finished-message write path are removed completely, not left behind as fallback code.
- [x] The thread store and related helpers have one clear persistence seam after the migration, not parallel "old vs new" save paths.
- [x] App-level duplicate persistence logic is removed so finished-thread writes happen through one dedicated seam instead of both `onFinish` and follow-up sync effects.
- [x] Status-based persistence helpers that only exist to support the duplicate write path are removed or inlined into the single finished-message persistence seam.
- [x] Structured suggestion parsing only accepts the AI SDK-native data-part shape still produced by the app; compatibility branches for no-longer-produced legacy part formats are removed.

## Blocked by

- [issues/done/083-ai-sdk-native-chat-server-stream.md](../done/083-ai-sdk-native-chat-server-stream.md)

## Context

The current app is already close to the correct shape here, but the architectural target should be explicit: persist message state, not just terminal text.

That keeps the system compatible with:

- AI SDK-native streaming
- structured message/data parts
- richer assistant metadata later

## Notes

- This is mainly a seam-hardening slice, not a UI redesign.
- Avoid reintroducing text-only persistence shortcuts.
- Close local persistence cleanup here where possible so `088` does not need to reason about thread-store internals in detail.
- Cleanup is part of the scope here, not optional follow-up work.
- Remove dead persistence paths outright instead of preserving them "just in case" when the current app no longer exercises them.

## Explicit cleanup targets

- Remove the duplicate App-side thread persistence path that mirrors finished messages back into the thread store outside the dedicated completion seam.
- Remove helper state and comparisons that only exist to support that duplicate persistence path.
- Remove status-driven persistability helpers if the final implementation persists directly from finished `UIMessage[]`.
- Remove legacy structured-suggestion part compatibility branches if no current producer or persisted fixture still depends on them.
- Keep only the metadata derivation that is still required for thread title/document restore behavior.

## Done

- Removed the duplicate App-side thread persistence effect so thread writes now happen only from the finished-message `onFinish` seam.
- Deleted the status-based chat persistence helpers and their obsolete tests; `chat-messages.ts` now only keeps shared text extraction.
- Tightened structured suggestion parsing to the AI SDK-native `data-rewrite-suggestions` part shape and added a regression test that rejects the removed legacy shape.
- Added an App-level persistence seam test that proves streaming-time message changes do not write into the thread store before `onFinish`.

## Key Decisions

- Finished `UIMessage[]` from `useChat(..., { onFinish })` are now treated as the sole durable source of truth for persisted thread messages.
- In-progress or errored turns are no longer mirrored into local thread persistence during streaming. This keeps one persistence seam, at the cost of not restoring unfinished turns after reload.
- Thread metadata derivation stays in the thread store so titles and active-document context are still recomputed from the persisted finished messages.

## Files Changed

- `app/src/App.tsx`
- `app/src/suggestions/structured.ts`
- `app/src/assistant-ui/transcript.test.ts`
- `app/src/utils/chat-messages.ts`
- `app/src/utils/chat-messages.test.ts`
- `app/src/__tests__/App.chat-persistence.test.tsx`

## Verification

- Passed: `npm.cmd run typecheck`
- Passed: `npm.cmd run test`

## Notes

- This slice intentionally stops persisting unfinished streaming/error states so persistence aligns with the finished-message lifecycle only.
- `088` should not need to reason about the removed duplicate thread-write path or the deleted legacy structured-part fallback anymore.
