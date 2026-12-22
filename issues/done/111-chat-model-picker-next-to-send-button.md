## Parent

- [issues/110-centralize-assistant-prompt-sources.md](110-centralize-assistant-prompt-sources.md)
- [issues/done/086-provider-seam-for-gemini-first-ai-sdk-chat.md](done/086-provider-seam-for-gemini-first-ai-sdk-chat.md)

## What to build

Add a Gemini model picker directly in the chat composer, positioned immediately to the left of the send button.

The picker should let the user choose the Gemini model for the next request without opening the global settings dialog. In its collapsed state, it should show only a short abbreviated label for the currently selected model.

The selected model must be included with the next sent message and used by the server for that request.

## Priority

Medium

## Type

AFK

## Acceptance criteria

- [ ] The chat composer shows a model-selection dropdown immediately to the left of the send button.
- [ ] The collapsed trigger shows only a short compact label for the active Gemini model, for example `2.5 F`, `2.5 Pro`, or another intentionally designed abbreviation.
- [ ] The dropdown contains a curated Gemini-only list of supported models rather than a free text input.
- [ ] Selecting a model updates the composer state immediately without requiring the user to reopen the chat or settings dialog.
- [ ] The selected model is included in the next outgoing chat request and the server uses it for that request.
- [ ] If the user changes the model and then sends a message, the newly selected model applies to that message even if the previous thread used a different model.
- [ ] The picker remains usable for both normal chat and `/edit` suggestion requests.
- [ ] The UI clearly handles the default state before the user has chosen a model explicitly.
- [ ] Tests cover model selection, abbreviated trigger label rendering, and propagation of the chosen model into the outgoing request body.

## Blocked by

- [issues/done/086-provider-seam-for-gemini-first-ai-sdk-chat.md](done/086-provider-seam-for-gemini-first-ai-sdk-chat.md)

## Context

The current runtime keeps Gemini model selection server-side only, with `GEMINI_MODEL` as the active source of truth.

That is simple for the MVP, but it makes model comparisons slow and hidden:

- the user cannot switch between `flash`, `pro`, or newer Gemini variants in the main workflow
- switching models currently requires server-side configuration rather than a product surface
- the composer already contains the send action, so model choice next to send is a natural and low-friction place to express "send this prompt with this model"

This issue intentionally scopes the picker to Gemini models only. It does not introduce multi-provider selection yet.

## Notes

- Prefer a compact product-owned abbreviation map instead of truncating raw model IDs mechanically.
- Treat the selected model as request configuration that should be attached to the outgoing message at send time.
- Keep the backend allowlisted: the client should choose from known options, and the server should still validate the chosen model ID.
- Be careful with in-flight requests: changing the picker while a request is already streaming should not retroactively change the model of that running request.
- The implementation should decide explicitly whether model choice is:
  - app-global assistant state
  - per-thread state
  - composer-local state with persistence
- The first iteration should stay Gemini-only and avoid pretending that provider switching already exists.

## Persistence recommendation

My recommendation for the first product iteration:

- persist the selected Gemini model in the assistant settings store, alongside the assistant API key
- read that value as the default composer selection for every chat
- send the selected model explicitly with each request

Why this is the best fit:

- it matches user expectation that model preference survives reloads
- it keeps the server stateless per request
- it aligns with the existing `assistantSettingsStore` boundary instead of inventing a second persistence path
- it still allows future refinement into per-thread overrides if the product later wants thread-specific model history

I would avoid making the first version thread-local only, because users usually expect "my chosen model" to persist across conversations and app restarts.
