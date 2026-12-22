## What to build

Add a dedicated project context bar above the composer that carries IDE-specific status such as selected file count, selected text presence, selected word count, active file context, and chat warnings into the new `assistant-ui` chat experience.

## Priority

High

## Type

AFK

## Acceptance criteria

- [ ] The chat panel shows a dedicated project context bar near the composer.
- [ ] The bar displays the current selected sources count and whether editor selection context is active.
- [ ] The bar includes selected word count, with a clear fallback when no text is selected.
- [ ] Existing warning states such as suggestion warnings can still be surfaced in the chat area.
- [ ] Source counts and visible context indicators stay consistent with the payload actually sent to chat.

## Blocked by

- [issues/done/048-assistant-ui-chat-shell-panel.md](048-assistant-ui-chat-shell-panel.md)
- [issues/archive/044-chat-context-assembly-module.md](../archive/044-chat-context-assembly-module.md)

## Context

The app already computes context-related state in `App.tsx`, including selected sources and editor selection length. A Copilot-like panel should surface that context explicitly so users understand what the model will see before they send a prompt.

## Notes

- Keep IDE-specific context UI outside generic library components.
- Prefer wording that matches the app's writing workflow instead of generic chat labels.

## Done

Added a dedicated project context bar above the `assistant-ui` composer so the chat panel now shows what context will be sent before the user submits a prompt.

Key decisions made:
- Introduced a shared chat-context helper that assembles both the outgoing request payload and the visible context summary, so source counts stay aligned with the actual chat payload.
- Counted checked files the same way the payload does, including unavailable PDF entries, which fixes the previous mismatch between visible source counts and sent context.
- Moved selection visibility into a dedicated context bar that shows source count, selection state, selected word count, and active file context without overloading the composer footer.
- Kept warning rendering in the chat area unchanged so suggestion warnings still surface alongside the new context bar.

Files changed:
- `app/src/App.tsx`
- `app/src/components/ChatPanel.tsx`
- `app/src/styles/chat.css`
- `app/src/utils/chat-context.ts`
- `app/src/__tests__/ChatPanel.test.tsx`
- `app/src/utils/chat-context.test.ts`

Verification:
- `npm run test`
- `npm run typecheck`

Blockers or notes for next iteration:
- The visible context bar now reflects the same source set as the payload, but future context slices can still deepen this helper into the fuller module described in issue `044`.

