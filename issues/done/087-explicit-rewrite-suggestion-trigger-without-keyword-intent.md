## Parent

- [issues/done/082-server-request-planning-and-legacy-intent-cleanup.md](../done/082-server-request-planning-and-legacy-intent-cleanup.md)
- [issues/done/084-structured-suggestions-without-tag-parsing.md](../done/084-structured-suggestions-without-tag-parsing.md)

## What to build

Restore the rewrite-suggestion workflow through an explicit product-owned slash command instead of keyword-based prompt intent detection.

This slice should make it clear to the app, server, and user when a request is normal chat and when it is a request to generate anchored rewrite suggestions.

## Priority

High

## Type

AFK

## Acceptance criteria

- [x] Users can explicitly request rewrite suggestions through a composer slash command without relying on prompt keywords such as "rewrite", "polish", or "umschreiben".
- [x] `/edit` is implemented as the first explicit suggestions command and behaves as a one-shot trigger for the current send only.
- [x] The command parsing path is intentionally extensible so future suggestion-oriented slash commands such as `/correct` can be added without reworking the transport contract.
- [x] The trigger sends `responseMode: "suggestions"` and `outputSchema: "rewrite-suggestions-v1"` through the existing chat request contract.
- [x] `/edit` may be sent on its own or with freeform instructions such as `/edit improve clarity` without changing the underlying suggestions contract.
- [x] Normal freeform chat prompts continue to send `responseMode: "chat"` even if they contain rewrite-like wording.
- [x] If open suggestions already exist, starting a new explicit suggestion request uses the existing discard-confirmation safety pattern.
- [x] Suggestion requests target the current editor selection when present, otherwise the active document context.
- [x] Tests cover the explicit trigger, request body shape, and the no-keyword-regression case.
- [x] The UI copy makes it clear that slash-command sends remain normal chat by default unless an explicit suggestions command such as `/edit` is used.

## Blocked by

- [issues/done/082-server-request-planning-and-legacy-intent-cleanup.md](../done/082-server-request-planning-and-legacy-intent-cleanup.md)

## Context

Issue `082` removed keyword-based rewrite intent detection from request planning. That cleaned up the contract, but it also means prompts like "Please rewrite this paragraph" now remain normal chat unless the app sends an explicit suggestion request.

The replacement should be an intentional user-facing slash command that owns the output intent directly.

`/edit` should be the first product-owned command in this family. It does not hardcode a narrow "rewrite only" behavior. Instead, it signals that the current send should return anchored suggestions, while the exact editing task remains flexible and is inferred from optional user instructions plus editor context.

The command should work as a one-shot trigger:

- `/edit`
- `/edit improve clarity`
- `/edit align this paragraph with the checked sources`

Normal non-command sends remain regular chat. The slash-command parsing should also be easy to extend later with additional suggestion commands such as `/correct` without changing the request contract shape again.

## Notes

- Implement this through the existing composer input flow rather than a parallel transport path.
- Keep provider-specific structured-output syntax out of the frontend.
- This issue may be implemented before or together with `084`; if `084` changes the app-facing suggestions response shape, this trigger should target that newer shape directly.
- Do not reintroduce keyword detection as the control path.
- Keep the slash-command handling lightweight and easy to extend for future suggestion-oriented commands.

## Outcome

- Added an app-owned slash-command parser at `app/src/assistant-ui/suggestion-slash-commands.ts`.
- `/edit` now automatically resolves to `responseMode: "suggestions"` plus `outputSchema: "rewrite-suggestions-v1"` inside the existing AI SDK request preparation path.
- The outgoing model-facing prompt strips the `/edit` token and falls back to a default suggestions prompt when the user sends bare `/edit`.
- Composer submission now reuses the existing suggestion-discard safety pattern before explicit suggestion requests proceed.
- Updated the chat placeholder copy to advertise `/edit` without changing the normal send path for freeform chat.

## Key decisions

- Kept slash-command parsing at the composer/runtime boundary rather than introducing a separate endpoint or transport path.
- Preserved one-shot behavior by deriving the output contract from the current outgoing message only.
- Left the transcript text unchanged for the user while normalizing the model-facing prompt sent through the AI SDK transport.
- Implemented the parser with a command registry so future suggestion-oriented commands can be added by extending one mapping.

## Files changed

- `app/src/assistant-ui/chat-runtime.tsx`
- `app/src/assistant-ui/chat-runtime.test.ts`
- `app/src/assistant-ui/suggestion-slash-commands.ts`
- `app/src/assistant-ui/suggestion-slash-commands.test.ts`
- `app/src/App.tsx`
- `app/src/components/ChatPanel.tsx`
- `app/src/suggestions/suggestion-transitions.ts`
- `app/src/__tests__/App.test.tsx`
- `app/src/__tests__/ChatPanel.test.tsx`
- `app/src/__tests__/suggestions.test.ts`
- `docs/assistant/chat-request-contract.md`

## Notes

- The parser is intentionally scoped to `/edit` for now. Future suggestion-oriented commands such as `/correct` should extend the same registry and still resolve to the existing `responseMode`/`outputSchema` seam unless product behavior diverges.
