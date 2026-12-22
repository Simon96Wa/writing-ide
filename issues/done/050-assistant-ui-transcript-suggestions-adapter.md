## What to build

Adapt the existing suggestion-aware transcript behavior to the new `assistant-ui` message rendering path so rewrite responses still expose parsed suggestions, fresh or stale status, and optional raw output without losing the current anchored rewrite workflow.

## Priority

High

## Type

AFK

## Acceptance criteria

- [x] Assistant messages rendered through `assistant-ui` still support parsing the existing `<suggestions>` block format.
- [x] Fresh and stale suggestion batch labels remain visible and correct.
- [x] The raw suggestions toggle can still reveal structured output when enabled.
- [x] Non-suggestion assistant replies still render cleanly as normal transcript messages.
- [x] Tests cover transcript projection and suggestion-aware rendering in the new path.

## Blocked by

- [issues/done/048-assistant-ui-chat-shell-panel.md](048-assistant-ui-chat-shell-panel.md)
- [issues/archive/045-chat-transcript-rendering-module.md](../archive/045-chat-transcript-rendering-module.md)

## Context

Suggestion parsing is a core part of the writing workflow, and the migration to `assistant-ui` should not regress that behavior. This slice keeps the current rewrite UX viable while moving transcript rendering onto the new chat infrastructure.

## Notes

- Reuse transcript policy extracted in Issue 045 where possible.
- Keep parsing and UI projection separate from the rendering library.

## Done

Adapted the `assistant-ui` transcript path so assistant rewrite replies still project suggestion-aware display state without leaving parsing policy embedded in the rendering component.

Key decisions made:
- Extracted assistant transcript projection into `app/src/assistant-ui/transcript.ts` so suggestion parsing, raw-block formatting, and fresh/stale label decisions are testable without rendering `assistant-ui`.
- Kept markdown rendering inside `ChatPanel` and limited the new module to display-state projection, matching the separation requested by Issue 045.
- Preserved the existing stale behavior contract by only marking batches stale when their message id is recorded as stale, while still showing fresh labels for current or previously applied suggestion batches.

Files changed:
- `app/src/assistant-ui/transcript.ts`
- `app/src/assistant-ui/transcript.test.ts`
- `app/src/components/ChatPanel.tsx`
- `app/src/__tests__/ChatPanel.test.tsx`

Verification:
- `npm run test`
- `npm run typecheck`
- Added focused transcript projection tests plus panel-level regression coverage for raw suggestion reveal and plain assistant replies.

Blockers or notes for next iteration:
- `ChatPanel` still accepts `activeSuggestionMessageId` from the wider app state for compatibility, but transcript projection currently only needs the stale-id list; a future cleanup slice can remove that prop if the broader suggestion workflow no longer depends on it.

