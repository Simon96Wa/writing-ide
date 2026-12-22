## What to build

Define and implement a provider-independent request contract for assistant output intent so skill-aware requests can resolve not only to prompt layers, but also to a stable `responseMode` and optional `outputSchema`.

This slice should extend the new skill architecture so rewrite and suggestion-oriented flows no longer rely on prompt text conventions alone to communicate the desired output shape.

## Priority

High

## Type

AFK

## Acceptance criteria

- [x] The app-owned request contract explicitly supports `responseMode` as a first-class field rather than deriving suggestion behavior from prompt text alone.
- [x] The contract supports an optional provider-independent `outputSchema` identifier for structured responses, for example `rewrite-suggestions-v1`.
- [x] Skill resolution can drive both prompt layering and output intent without embedding provider-specific schema details in `SKILL.md`.
- [x] The contract is documented clearly enough that later provider adapters can map it to Gemini, OpenAI, Anthropic, or other provider-native structured output mechanisms.
- [x] At least one current suggestion-producing flow resolves through the new `responseMode` and `outputSchema` path end to end.
- [x] Tests cover contract composition and request preparation through the existing transport seam.

## Blocked by

- [issues/done/068-skill-registry-and-prompt-layering-contract.md](../done/068-skill-registry-and-prompt-layering-contract.md)

## Context

Issue `068` introduced skill discovery, normalization, and layered prompt composition, but the current request contract still stops short of expressing the desired output shape in a stable, provider-independent way.

That leaves suggestion behavior split between product-side skill intent and provider-side prompt instructions. Before provider abstractions and structured-output normalization deepen, the app should own one stable contract for:

- what the user is trying to do
- whether the request expects plain chat text or structured suggestions
- which internal output schema the result should normalize to

## Notes

- Keep `responseMode` product-owned and provider-independent.
- Keep `outputSchema` as an internal contract such as `rewrite-suggestions-v1`, not a provider-native API detail.
- Do not move JSON schema syntax or provider-specific tool/response-format instructions into `SKILL.md`.
- Prefer evolving the current `promptEnvelope` into a richer request contract rather than introducing a second parallel request shape.
- This slice should strengthen the seam used by the current frontend transport without requiring an immediate transport rewrite.

## Implemented

- Added a product-owned output-intent contract in `app/src/assistant/output-contract.ts` and extended `AssistantPromptEnvelope` with optional `outputSchema`.
- Moved rewrite output intent into normalized skill metadata so `composeAssistantPrompt()` now copies `responseMode` and `outputSchema` from resolved skill intent instead of hard-coding `rewrite-selection`.
- Extended the backend request contract in `server/app/main.py` to consume `outputSchema` and use it as the primary switch for provider-native structured rewrite handling.
- Restored and aligned the Gemini structured-suggestions path so `rewrite-suggestions-v1` is normalized server-side back into the existing `<suggestions>` compatibility contract, with the text fallback still available when no schema is declared or structured output is invalid.
- Updated the assistant contract documentation in `docs/assistant/skill-registry-contract.md` so later provider adapters have a stable app-owned seam to target.

## Files Changed

- `app/src/assistant/output-contract.ts`
- `app/src/assistant/prompt-composition.ts`
- `app/src/assistant/prompt-composition.test.ts`
- `app/src/assistant/skills/bundled-skills.ts`
- `app/src/assistant/skills/skill-parser.ts`
- `app/src/assistant/skills/skill-types.ts`
- `app/src/assistant-ui/chat-runtime.test.ts`
- `docs/assistant/skill-registry-contract.md`
- `server/app/main.py`
- `server/tests/test_prompt_contract.py`
- `server/tests/test_structured_suggestions.py`

## Notes For Next Iteration

- `promptEnvelope.version` remains `assistant-prompt-v1`; if the contract expands further, issue `082` can decide whether request-planning extraction also warrants a version bump.
- Legacy keyword-based rewrite detection still exists as a compatibility fallback when no prompt envelope is present, but the primary suggestion path now flows through explicit `responseMode` and `outputSchema`.
