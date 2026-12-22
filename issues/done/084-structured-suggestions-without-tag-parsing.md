## Parent

- [issues/done/082-server-request-planning-and-legacy-intent-cleanup.md](../done/082-server-request-planning-and-legacy-intent-cleanup.md)

## What to build

Replace the legacy `<suggestions>...</suggestions>` compatibility contract with an app-owned structured suggestions path built around the Vercel AI SDK structured output primitives.

This slice should move rewrite suggestions out of assistant free text and into a typed contract that the frontend can consume without custom tag parsing.

The target path should support the current AI SDK structured-output streaming model: structured suggestions may stream progressively, but the app-owned suggestion batch only becomes authoritative once the final anchored object passes schema validation.

## Priority

High

## Type

AFK

## Acceptance criteria

- [x] Suggestion-oriented requests use explicit `responseMode: "suggestions"` and `outputSchema: "rewrite-suggestions-v1"`.
- [x] Suggestions are generated through an AI SDK structured output path compatible with streamed structured outputs, for example `streamText` with `Output.object(...)`, or an equivalent SDK-native structured streaming primitive.
- [x] The server validates the final anchored suggestion schema before the app treats a suggestion batch as authoritative.
- [x] If partial structured outputs are exposed during streaming, they are delivered as explicit structured data updates rather than embedded assistant text, and they do not bypass final validation.
- [x] The frontend no longer depends on parsing `<suggestions>` blocks for the primary suggestions path.
- [x] Suggestion ingestion in the app is driven by structured message or data parts instead of scanning assistant text after the fact.
- [x] The existing editor suggestion workflow still receives all required anchored fields.
- [x] The existing suggestion matcher and apply flow still resolve suggestions from the same anchored fields (`textBefore`, `textToReplace`, `textAfter`, `textReplacement`, `reason`, optional `position`/`author`) even though the transport contract changes.
- [x] Suggestion batch identity and stale-state handling still work without relying on a legacy assistant text message id being parsed after completion.
- [x] Any remaining legacy parser path is clearly marked as fallback or deleted.
- [x] Suggestion-specific server code that only exists to translate structured output back into embedded assistant text is removed where no longer needed.
- [x] Transcript or UI code that only exists to expose raw legacy suggestion payloads is removed or explicitly marked as temporary if another slice still depends on it.
- [x] The temporary TypeScript-to-FastAPI suggestion proxy is deleted once the structured suggestions path is live, including `LEGACY_SUGGESTIONS_URL`-only server plumbing and the FastAPI `/api/legacy/suggestions` endpoint if no fallback remains necessary.
- [x] Frontend code that only exists to scan completed assistant text for `<suggestions>` blocks is removed from the live runtime path instead of being kept in parallel with the new structured suggestions seam.
- [x] Chat transcript affordances that only exist for the raw legacy suggestions block, such as parser-driven raw block toggles, are removed rather than carried forward beside the structured path.
- [x] Tests cover the structured suggestions seam directly, including final validation, batch replacement, and any intentional partial-update behavior.

## Blocked by

- [issues/done/082-server-request-planning-and-legacy-intent-cleanup.md](../done/082-server-request-planning-and-legacy-intent-cleanup.md)

## Context

The current structured suggestion work improved reliability, but it still normalizes everything back into a legacy text contract. That keeps avoidable complexity alive in:

- server normalization
- frontend parsing
- transcript handling

This slice turns structured output into the app-facing source of truth.

The new source of truth should be a typed suggestion payload, not assistant prose that happens to contain machine-readable data. If the structured output is streamed progressively, the app should treat those updates as stream-state, while the validated final suggestion batch remains the only source used for durable suggestion state and editor actions.

## Notes

- A dedicated suggestions endpoint is acceptable if it reduces complexity more than multiplexing everything through one chat stream.
- If you keep suggestions on `/api/chat`, prefer typed message/data parts over embedded JSON in assistant text.
- If partial structured outputs are shown, prefer explicit reconciled data parts for in-progress suggestion state. Do not reintroduce parser-driven text compatibility just to surface intermediate output.
- Do not regress the anchored matcher contract required by the editor.
- Decide explicitly whether partial suggestions are only a transient UI affordance or part of persisted message state. If they are transient, keep persistence focused on the final validated batch.
- Define the app-owned suggestion payload shape clearly in this slice, including how batch identity maps to transcript state, stale-state tracking, and editor ownership.
- Prefer one live ingestion path only. Do not keep both structured suggestion ingestion and legacy assistant-text parsing active in parallel after this slice lands.
- The expected direct cleanup in this slice includes, where replaced cleanly: the TypeScript proxy to `LEGACY_SUGGESTIONS_URL`, the FastAPI `/api/legacy/suggestions` route, frontend `<suggestions>` parser helpers, post-hoc assistant-text scanning that feeds the suggestion store, and raw legacy suggestions transcript toggles.
- Prefer deleting local suggestion-compatibility code in this slice as soon as the replacement path is proven; issue `088` should only catch stragglers.
- Before this slice, the only live legacy server bridge for suggestions was explicit: the TypeScript chat server proxied suggestion requests to FastAPI `/api/legacy/suggestions` via `LEGACY_SUGGESTIONS_URL`. This slice replaced that bridge with the structured AI SDK suggestions path and deleted the proxy and FastAPI legacy endpoint.

## Done

- Replaced the TypeScript-to-FastAPI suggestions proxy with an AI SDK-native structured suggestions path in `app/server/chat-server.ts`.
- Suggestions now use `streamText` with `Output.object(...)`, validated final output, and `data-rewrite-suggestions` UI message parts.
- Partial structured outputs are emitted only as transient data parts; the app stores suggestions only from the final validated data part.
- Added a shared structured suggestions data contract in `app/src/suggestions/structured.ts`.
- Updated the frontend to ingest final structured suggestion data parts instead of parsing assistant text.
- Updated the chat transcript rendering to display suggestion reasoning and status from structured data parts.
- Removed the raw legacy suggestions toggle and related chat CSS.
- Deleted the frontend `<suggestions>` parser.
- Deleted the FastAPI `/api/legacy/suggestions` implementation and kept FastAPI as a health-only stub.
- Deleted obsolete Python legacy suggestions tests and replaced app/server tests with structured data-part coverage.
- Updated `docs/assistant/chat-request-contract.md` to describe the structured suggestions runtime.

## Files Changed

- `app/server/chat-server.ts`
- `app/server/chat-server.test.ts`
- `app/src/App.tsx`
- `app/src/assistant-ui/transcript.ts`
- `app/src/assistant-ui/transcript.test.ts`
- `app/src/components/ChatPanel.tsx`
- `app/src/styles/chat.css`
- `app/src/suggestions/structured.ts`
- `app/src/suggestions/parser.ts`
- `app/src/__tests__/ChatPanel.test.tsx`
- `app/src/__tests__/suggestions.test.ts`
- `docs/assistant/chat-request-contract.md`
- `server/app/main.py`
- `server/tests/test_structured_suggestions.py`
- `issues/done/088-remove-chat-legacy-compatibility-paths.md`

## Verification

- Passed: `npm.cmd run typecheck`
- Passed: `npm.cmd run test`
- Passed: `C:\msys64\ucrt64\bin\python.exe -m py_compile server/app/main.py`

## Notes

- The default `python` launcher failed in this environment with a Windows session error, so verification used the MSYS Python path already used elsewhere in this repo.
- `088` should now focus on remaining non-runtime compatibility descriptions or request-planning fallbacks, not the deleted suggestions proxy/parser path.
