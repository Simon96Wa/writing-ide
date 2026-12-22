## Parent

- [issues/done/083-ai-sdk-native-chat-server-stream.md](../done/083-ai-sdk-native-chat-server-stream.md)

## What to build

Define and implement a provider seam optimized for the Vercel AI SDK so Gemini stays the MVP default while later provider switching does not require request-contract or frontend changes.

## Priority

Medium

## Type

AFK

## Acceptance criteria

- [x] The app-owned request contract stays provider-independent.
- [x] Gemini remains the default configured provider for the MVP path.
- [x] Provider/model selection is isolated to the server-side adapter or gateway configuration layer.
- [x] The frontend does not branch on provider for chat vs suggestion handling.
- [x] The repo documents whether the preferred path is direct provider adapters, AI Gateway, or a staged migration between them.
- [x] Provider-specific branching that no longer belongs in shared request-planning, frontend transport, or transcript code is removed.
- [x] The final seam avoids keeping both ad-hoc Gemini-specific code and the new provider abstraction active in parallel longer than necessary.

## Blocked by

- [issues/done/083-ai-sdk-native-chat-server-stream.md](../done/083-ai-sdk-native-chat-server-stream.md)

## Context

The current product boundary already gestures toward provider neutrality, but the implementation is still effectively Gemini-shaped. Once the chat path is moved closer to the AI SDK, the provider seam should be made explicit so the MVP does not hard-code future architecture decisions.

## Notes

- Keep this slice intentionally narrow: provider seam, not full multi-provider UI.
- It is enough for this slice to make Gemini-first architecture clean and swappable.
- Prefer moving and deleting Gemini-shaped logic rather than wrapping it twice; issue `088` should not become the first place provider cleanup happens.
- Cleanup that belongs here:
  - remove the frontend pseudo-multi-provider settings shape if it only mirrors the current Gemini default
  - remove the disabled provider picker from the MVP settings dialog
  - move Gemini model and adapter selection out of shared request-mapping helpers and into one server-side provider module
  - document the preferred near-term path as direct AI SDK provider adapters, with AI Gateway left as a later migration option

## Done

- Reduced frontend assistant settings to a flat `apiKey` model while keeping one explicit legacy hydration seam for previously persisted nested Gemini settings.
- Removed the disabled provider picker from the settings dialog so the MVP UI no longer pretends to support live provider switching.
- Moved provider selection, model selection, fake-model fallback, and provider-specific missing-key messaging behind `app/server/provider.ts`.
- Simplified the shared request contract so chat request settings are no longer Gemini-shaped.
- Documented the preferred seam as direct AI SDK provider adapters now, with AI Gateway as a later server-side migration if needed.

## Files Changed

- `app/server/provider.ts`
- `app/server/chat-request.ts`
- `app/server/chat-request.test.ts`
- `app/server/chat-server.ts`
- `app/src/settings/store.ts`
- `app/src/settings/store.test.ts`
- `app/src/components/AssistantSettingsDialog.tsx`
- `app/src/assistant-ui/chat-runtime.test.ts`
- `app/src/__tests__/App.test.tsx`
- `docs/assistant/chat-request-contract.md`
- `issues/done/086-provider-seam-for-gemini-first-ai-sdk-chat.md`

## Verification

- `npm.cmd run test`
- `npm.cmd run typecheck`
