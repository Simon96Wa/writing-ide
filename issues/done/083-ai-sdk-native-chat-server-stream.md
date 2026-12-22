## Parent

- [issues/done/082-server-request-planning-and-legacy-intent-cleanup.md](../done/082-server-request-planning-and-legacy-intent-cleanup.md)

## What to build

Introduce a thin Vercel AI SDK-native server path for normal chat responses and make it the preferred implementation target for `/api/chat`.

This slice should replace manually assembled chat streaming behavior with the standard AI SDK streaming path while keeping the existing frontend runtime integration usable.

## Priority

High

## Type

AFK

## Acceptance criteria

- [x] A thin TypeScript server path exists for normal chat generation using `streamText`.
- [x] The new path returns an AI SDK-native stream response rather than manually emitting custom SSE events.
- [x] The request mapping from app-owned contract to model input is centralized in one place.
- [x] Gemini remains the MVP provider for this slice.
- [x] The frontend can use the new chat path without adding new provider-specific parsing logic.
- [x] The migration path between the current FastAPI chat route and the new server path is documented clearly.
- [x] Chat-specific legacy streaming helpers that are superseded by the new path are removed.
- [x] Any duplicate chat-server code paths introduced during migration are collapsed back to one preferred runtime path before the issue is closed.

## Blocked by

- [issues/done/082-server-request-planning-and-legacy-intent-cleanup.md](../done/082-server-request-planning-and-legacy-intent-cleanup.md)

## Context

Today `server/app/main.py` mixes:

- request interpretation
- context formatting
- provider invocation
- manual SSE emission

That makes the transport more custom than necessary. The AI SDK already provides the stream abstraction we want to target.

## Notes

- Keep this slice focused on plain chat, not structured suggestions.
- Hono or a minimal Node server are both acceptable if they keep the seam thin.
- It is acceptable to keep FastAPI temporarily for non-chat concerns if the chat path itself is simplified first.
- Do local cleanup in this slice where ownership is clear; issue `088` is for cross-cutting leftovers, not an excuse to keep dead chat-stream code around.

## Done

- Added `app/server/chat-server.ts` as the preferred `/api/chat` runtime for normal chat. It uses `streamText` and returns `toUIMessageStreamResponse()`.
- Centralized app-contract to model-message mapping in `app/server/chat-request.ts`.
- Added `@ai-sdk/google` and kept Gemini as the MVP provider.
- Updated Vite to proxy `/api` to the TypeScript chat server on port `8002`; the frontend continues to use `/api/chat`.
- Retained FastAPI only as the temporary legacy suggestions compatibility route at `/api/legacy/suggestions`; FastAPI no longer owns `/api/chat`.
- Documented the runtime migration in `docs/assistant/chat-request-contract.md`.
- Renamed the temporary suggestions proxy to `LEGACY_SUGGESTIONS_URL` so the remaining compatibility path is explicit and removable.
- Removed the remaining FastAPI `/api/chat` route stub and deleted an unused Python chat context model. The only remaining FastAPI runtime path is the explicitly named legacy suggestions endpoint, which is now assigned to issue `084`/`088` cleanup.
- Left non-chat compatibility intentionally visible for follow-up: the legacy suggestions endpoint/proxy belongs to `084`, and the old `promptEnvelope` request-planning fallback is now tracked by `088`.

## Files Changed

- `app/server/chat-server.ts`
- `app/server/chat-request.ts`
- `app/server/fake-language-model.ts`
- `app/server/chat-server.test.ts`
- `app/server/chat-request.test.ts`
- `app/package.json`
- `app/package-lock.json`
- `app/tsconfig.node.json`
- `app/vite.config.ts`
- `docs/assistant/chat-request-contract.md`
- `server/app/main.py`
- `server/tests/test_structured_suggestions.py`
- `issues/done/084-structured-suggestions-without-tag-parsing.md`
- `issues/done/088-remove-chat-legacy-compatibility-paths.md`
- `issues/audit/CHAT_AUDIT.md`

## Verification

- `npm.cmd run test`
- `npm.cmd run typecheck`
- `npx.cmd eslint server`
- `$env:PYTHONPATH='server'; uv run --with-requirements server\requirements.txt python -m unittest discover -s server\tests`

`npm.cmd run lint` still fails on pre-existing lint findings outside this slice; the new `app/server` files pass targeted ESLint.
