## What to build

Introduce an `assistant-ui` runtime provider that can drive the existing chat endpoint end-to-end while preserving the current context payload and streaming behavior. This slice establishes the migration seam so the current chat panel can later be replaced without changing the backend contract first.

## Priority

High

## Type

AFK

## Acceptance criteria

- [x] An `assistant-ui` runtime provider exists in the app and can send a prompt through the current `/api/chat` flow.
- [x] The existing context payload shape for selected text, active file, and checked files is still sent with chat requests.
- [x] Assistant responses still stream into the UI instead of waiting for a full response.
- [x] The app can keep using the current Vercel AI SDK path during this slice.
- [x] Focused tests cover runtime setup or request adaptation without requiring the full panel UI.

## Blocked by

None - can start immediately

## Context

The project already has a working streaming chat path in `App.tsx`, but the current chat UI and transport wiring are tightly coupled. Before moving to a Copilot-like `assistant-ui` shell, the app needs a dedicated runtime seam that keeps today's backend contract stable.

## Notes

- Keep the current `/api/chat` endpoint for this slice.
- Do not remove the Vercel AI SDK yet.
- Aim for a migration seam, not a visible redesign.

## Done

Implemented an `assistant-ui` runtime seam without changing the visible chat panel.

Key decisions made:
- Kept the current Vercel AI SDK `useChat` flow and wrapped it with `useAISDKRuntime` so existing app code can still read `messages`, `sendMessage`, and streaming status directly.
- Moved chat request enrichment into `app/src/assistant-ui/chat-runtime.tsx` using `AssistantChatTransport`, so selected text and file context continue to be sent to `/api/chat` and are still mirrored onto the last user message metadata.
- Added an `AssistantRuntimeProvider` boundary around the app to establish the migration seam now, while deferring any `assistant-ui` visual shell work to issue 048.

Files changed:
- `app/package.json`
- `app/package-lock.json`
- `app/src/App.tsx`
- `app/src/assistant-ui/chat-runtime.tsx`
- `app/src/assistant-ui/chat-runtime.test.ts`

Verification:
- `npm run test`
- `npm run typecheck`

Blockers or notes for next iteration:
- The runtime provider now exists, but no `assistant-ui` thread primitives are rendered yet; issue 048 can swap the bespoke `ChatPanel` shell over to `assistant-ui` on top of this seam.
