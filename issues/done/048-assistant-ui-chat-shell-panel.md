## What to build

Replace the current handwritten chat transcript and composer shell with an `assistant-ui` based chat panel that fits the existing three-panel IDE layout and preserves the current panel styling expectations.

## Priority

High

## Type

AFK

## Acceptance criteria

- [x] The chat panel renders through `assistant-ui` primitives or components instead of the current bespoke transcript/composer shell.
- [x] The new panel still lives inside the existing resizable chat column and respects current panel layout behavior.
- [x] Empty state, streaming state, input disablement, and send interaction still work end-to-end.
- [x] The new shell leaves clear extension points for quick actions, context badges, and thread history.
- [x] Tests cover the panel shell behavior without depending only on visual inspection.

## Blocked by

- [issues/done/047-assistant-ui-runtime-provider-spike.md](047-assistant-ui-runtime-provider-spike.md)

## Context

The current `ChatPanel` mixes transcript rendering, composer behavior, raw toggle state, and panel chrome in one component. This slice moves the shell onto `assistant-ui` so later slices can plug in Copilot-like features without rebuilding the foundation.

## Notes

- Preserve the current panel-level CSS vocabulary where practical.
- Prefer `assistant-ui` primitives over a large style-system rewrite.

## Done

Replaced the bespoke chat transcript/composer shell with an `assistant-ui` panel while keeping the existing IDE column layout and styling contract intact.

Key decisions made:
- Moved request-context enrichment fully into the `assistant-ui` transport seam so composer-driven sends still include selected text, active file, and checked files without keeping the old handwritten submit path.
- Rebuilt `ChatPanel` around `ThreadPrimitive`, `MessagePrimitive`, and `ComposerPrimitive`, while preserving the current raw-suggestions toggle, suggestion status rendering, and panel-level styling vocabulary.
- Added explicit shell slots for thread history, quick actions, and context badges so later assistant-ui slices can extend the panel without reopening the shell migration.
- Followed up with a runtime fix so the `assistant-ui` transport reads the latest request-body callback at send time instead of holding on to the initial empty context state; this restores active file, checked files, and selected text in real chat requests.

Files changed:
- `app/src/App.tsx`
- `app/src/assistant-ui/chat-runtime.tsx`
- `app/src/assistant-ui/chat-runtime.test.ts`
- `app/src/components/ChatPanel.tsx`
- `app/src/__tests__/ChatPanel.test.tsx`
- `app/src/styles/chat.css`

Verification:
- `npm run test`
- `npm run typecheck`
- Added a regression test that asserts lazy request-body context is resolved at send time.

Blockers or notes for next iteration:
- The shell now runs on `assistant-ui`, but deeper follow-up slices still need to plug real quick actions, visible context badges, and thread history behaviors into the reserved extension slots.

