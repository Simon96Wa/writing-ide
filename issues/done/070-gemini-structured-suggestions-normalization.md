## Parent

[ADR 0003: Safe anchored rewrite suggestions](../../docs/adr/0003-safe-anchored-rewrite-suggestions.md)

## What to build

Implement a Gemini-backed structured-suggestions path that produces anchored rewrite suggestions through server-side normalization while preserving the current frontend compatibility contract for the suggestion-aware chat and editor workflow.

This slice should improve rewrite reliability end to end without forcing the frontend to understand provider-native structured output directly.

## Priority

High

## Type

AFK

## Acceptance criteria

- [x] Rewrite-oriented chat requests can trigger a structured-suggestions mode on the server.
- [x] The server defines and validates the anchored suggestion schema with the current required fields.
- [x] Gemini structured output or tool-style output is normalized server-side into the existing assistant message compatibility contract.
- [x] If structured output is unavailable, missing, or invalid, the current text-based compatibility path remains available as a fallback.
- [x] The existing suggestion-aware transcript and editor workflow continue to work without provider-specific frontend parsing.
- [x] Tests cover successful normalization, invalid structured payloads, and fallback to the compatibility path.

## Blocked by

- [issues/assistant_ui/068-skill-registry-and-prompt-layering-contract.md](068-skill-registry-and-prompt-layering-contract.md)

## Context

Suggestions are a core writing workflow, but the current implementation is still tightly tied to prompt wording and a `<suggestions>` text block. This slice is the first structured-output reliability upgrade inside the current compatibility envelope.

## Notes

- Keep the current `/api/chat` path and streamed assistant-message shape stable for this slice.
- Prefer server-owned normalization over frontend parsing of provider-native payloads.
- Reuse the existing frontend SDK path and focus custom logic on backend normalization and stable app-facing contracts.

## Implemented

- Added server-owned anchored suggestion models plus a structured response schema in `server/app/main.py`.
- Split suggestion-mode prompt handling into a structured Gemini instruction and the existing text-compatibility instruction.
- Added a structured Gemini-first path for `responseMode: suggestions` that validates structured payloads, normalizes them into reasoning plus `<suggestions>` JSON, and streams that normalized text through the existing SSE message contract.
- Kept the existing text streaming path as the fallback when structured output is missing, invalid, or raises an exception.
- Covered the new behavior with backend tests for structured normalization, tool-style payload extraction, invalid payload rejection, fallback streaming, and prompt-instruction selection.

## Files Changed

- `server/app/main.py`
- `server/tests/test_prompt_contract.py`
- `server/tests/test_structured_suggestions.py`

## Notes For Next Iteration

- The structured suggestions branch currently buffers the provider response before replaying it as SSE text, which is acceptable for this reliability slice but should remain isolated as issue `071` introduces a provider abstraction.
- The implementation accepts both JSON-text and tool-style payload extraction, but still normalizes everything back into the legacy `<suggestions>` contract until the frontend owns a newer stable app-facing shape.
