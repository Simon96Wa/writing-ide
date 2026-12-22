## Parent

- [issues/audit/CHAT_SIMPLIFICATION_ROADMAP.md](../audit/CHAT_SIMPLIFICATION_ROADMAP.md)
- [issues/audit/CHAT_AUDIT.md](../audit/CHAT_AUDIT.md)

## What to build

Reset and align the current chat request contract so the existing implementation can be simplified before deeper migration work begins.

This slice should clean up request-planning drift, remove legacy intent heuristics as the primary control path, and establish one app-owned contract that later Vercel AI SDK-native server work can target directly.

## Priority

High

## Type

AFK

## Acceptance criteria

- [x] The chat request contract is documented and implemented consistently across frontend, backend, tests, and issue docs.
- [x] The stable app-owned request seam supports `messages`, `context`, `settings`, `responseMode`, and optional `outputSchema`.
- [x] Suggestion-oriented flows no longer rely on keyword-based rewrite intent detection.
- [x] Legacy intent detection is removed from request planning.
- [x] Drifted references to missing issue/doc paths are corrected where this slice touches them.
- [x] The current `/api/chat` path remains functional while the contract is cleaned up.

## Blocked by

- [issues/done/081-response-mode-and-output-schema-contract.md](../done/081-response-mode-and-output-schema-contract.md)

## Context

The audit and roadmap show that the main source of complexity is not the chat UI itself, but the drift between:

- the request contract implied by tests
- the contract currently implemented in `server/app/main.py`
- the legacy rewrite keyword path
- the desired provider-independent `responseMode` / `outputSchema` seam

Before transport or provider work is changed, the system needs one coherent contract again.

## Notes

- Treat this as a contract-reset issue, not yet a transport rewrite.
- Prefer deleting or isolating legacy branches over adding new parallel logic.
- Keep provider-native schema syntax out of the frontend request contract.
- If `promptEnvelope` still exists anywhere in the flow, decide explicitly whether it remains the envelope or whether `responseMode` / `outputSchema` become the simpler direct seam.

## Implemented

- Documented the direct `/api/chat` contract in `docs/assistant/chat-request-contract.md`.
- Extended the frontend transport seam so requests carry `messages`, `context`, `settings`, explicit `responseMode`, and optional `outputSchema`.
- Added frontend request planning that keeps explicit output contract fields first and defaults to `chat`.
- Added backend request planning in `server/app/main.py`: direct fields are primary, `promptEnvelope` is a compatibility fallback, and keyword rewrite detection is removed.
- Restored the structured Gemini suggestions path behind the app-owned `rewrite-suggestions-v1` schema identifier while preserving the existing streamed `<suggestions>` compatibility output.
- Updated the chat simplification roadmap where it still said the 082 issue path was missing.

## Files Changed

- `app/src/assistant-ui/chat-runtime.tsx`
- `app/src/assistant-ui/chat-runtime.test.ts`
- `app/src/App.tsx`
- `app/src/__tests__/App.test.tsx`
- `app/src/__tests__/suggestions.test.ts`
- `app/src/components/ChatPanel.tsx`
- `app/src/suggestions/suggestion-transitions.ts`
- `app/src/types/chat.ts`
- `docs/assistant/chat-request-contract.md`
- `issues/audit/CHAT_SIMPLIFICATION_ROADMAP.md`
- `issues/done/087-explicit-rewrite-suggestion-trigger-without-keyword-intent.md`
- `server/app/main.py`
- `server/tests/test_structured_suggestions.py`

## Verification

- Passed: `npm.cmd run test`
- Passed: `npm.cmd run typecheck`
- Passed: `npm.cmd run test -- --run src/assistant-ui/chat-runtime.test.ts src/__tests__/suggestions.test.ts src/__tests__/App.test.tsx`
- Passed: `C:\msys64\ucrt64\bin\python.exe -m py_compile server/app/main.py server/tests/test_structured_suggestions.py`
- Blocked: Python test execution with `unittest`/`pytest` because the available Python environment has no server dependencies installed (`dotenv`, `fastapi`, `pydantic`) and no `pytest`/`pip`.

## Notes For Next Iteration

- `promptEnvelope` is no longer the primary request envelope; direct `responseMode` and `outputSchema` are the app-owned seam.
- Freeform rewrite prompts now remain normal chat. Issue `087` should restore suggestion generation through an explicit UI or skill-driven trigger.
