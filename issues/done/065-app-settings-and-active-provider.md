## What to build

Add an assistant settings flow so users can configure the single app-wide LLM provider and set the active API key without editing `.env`.

This slice should deliver a working settings path end to end, including persisted settings, active provider state for the app, and a clear migration away from `.env`-based API-key handling.

## Priority

High

## Type

AFK

## Acceptance criteria

- [x] The already existing settings-menu icon in the sidebar is used as the only entry point for assistant settings.
- [x] The app supports exactly one active provider setting at a time, with Gemini as the only available MVP provider.
- [x] The configured API key persists locally across reloads.
- [x] Assistant API-key handling no longer depends on `.env` configuration.
- [x] The active provider and settings state are available through a dedicated app-facing settings module instead of being embedded ad hoc in UI components.
- [x] Tests cover settings persistence and active-provider restoration behavior.

## Blocked by

None - can start immediately.

## Context

The assistant concept now assumes one app-wide active provider and settings-driven API-key management via the existing sidebar settings entry point. This slice establishes the first owned settings boundary so later provider abstraction and Electron migration work have a stable source of truth.

## Notes

- Remove API-key reliance on `.env` as part of this slice rather than supporting both configuration paths in parallel.
- Browser-local API-key storage is acceptable for the MVP, but should be treated as a temporary compromise.
- Keep the settings model serializable and Electron-ready.

## Implemented

- Added a dedicated app-facing assistant settings store in `app/src/settings/store.ts` with a serializable `activeProvider + providers.gemini.apiKey` model persisted in `localStorage`.
- Wired the existing sidebar settings icon to a modal settings flow via `app/src/components/AssistantSettingsDialog.tsx` and `app/src/components/MenuBar.tsx`.
- Hydrated and consumed assistant settings in `app/src/App.tsx`, then threaded them through `app/src/assistant-ui/chat-runtime.tsx` as part of the chat request body.
- Switched `server/app/main.py` to resolve the Gemini API key from request settings and return `400` when the key is missing instead of reading `GEMINI_API_KEY` from `.env`.

## Files Changed

- `app/src/App.tsx`
- `app/src/__tests__/App.test.tsx`
- `app/src/assistant-ui/chat-runtime.tsx`
- `app/src/assistant-ui/chat-runtime.test.ts`
- `app/src/components/AssistantSettingsDialog.tsx`
- `app/src/components/MenuBar.tsx`
- `app/src/settings/store.ts`
- `app/src/settings/store.test.ts`
- `app/src/styles/panel.css`
- `server/app/main.py`

## Notes For Next Iteration

- Browser-local API-key storage remains an MVP compromise and should move to a stronger storage boundary for Electron, likely OS-keychain backed.
- The provider model is intentionally provider-neutral at the app boundary, but only Gemini is currently exposed and validated.
