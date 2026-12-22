## What to build

Keep Chat and structured Rewrite Suggestions working when a selected non-default Gemini model is retired or cannot perform the required model capability. For a model-specific provider failure, the app retries the affected operation exactly once with the current standard Flash model, persists that model as the new selection after a successful retry, and explains the switch to the writer.

The fallback must be deliberately narrow: authentication, network, timeout, rate-limit, and safety failures retain the established ordinary error flow and must never trigger a model switch or retry.

## Priority

High

## Type

AFK

## Acceptance criteria

- [ ] The provider boundary classifies unavailable-model and unsupported-required-capability errors as model-specific failures suitable for fallback.
- [ ] A normal Chat request that fails for a model-specific reason retries exactly once with the current persisted standard model.
- [ ] A structured Rewrite Suggestions request that fails because the selected model cannot perform the required structured-output capability retries exactly once with the standard model.
- [ ] After a successful fallback retry, the standard model becomes the persistent selected model for future requests.
- [ ] The writer receives a concise, accessible notice explaining that the previous model was unavailable or unsupported and that the standard model was used instead.
- [ ] Retry success preserves the existing streamed Chat and structured Rewrite Suggestions response contracts.
- [ ] Authentication, authorization, network, timeout, rate-limit, safety, and unknown provider failures do not change the selection and do not receive a fallback retry.
- [ ] A fallback retry is never attempted when the failed model already is the standard model.
- [ ] Failure after the one permitted fallback retry follows the ordinary visible assistant error path.

## Offline behavior

- [ ] The fallback path respects the central `connectivity/capabilities` boundary and does not issue an additional provider request when assistant connectivity is unavailable.
- [ ] Offline and server-unavailable failures retain ordinary error behaviour; they do not trigger a model switch.
- [ ] The feature adds no request queue, background retry, or caching of chat, rewrite, workspace, or credential data.
- [ ] Model-specific and non-model-specific failure behaviour is covered by automated tests.

## Existing capabilities

- Inspected libraries and project abstractions: the active Vercel AI SDK `streamText` paths already serve normal chat and structured rewrite output through one direct Gemini provider seam.
- Reusable APIs, components, or utilities: provider model creation, Assistant Settings persistence, app-owned chat request planning, streamed UI-message responses, structured rewrite normalization, and assistant request error presentation.
- Custom logic is necessary because the AI SDK normalizes provider invocation but does not encode this product-specific distinction between recoverable model availability failures and other provider failures, nor does it own persistent user-selection changes.

## Blocked by

- [130 Dynamic Gemini Model Catalog Picker](130-dynamic-gemini-model-catalog-picker.md)
- [131 Resilient Gemini Model Catalog Startup Recovery](131-resilient-gemini-model-catalog-startup-recovery.md)

## Labels

- needs-triage

## Context

- [ADR 0007: Gemini model catalog is discovered and policy-filtered](../../docs/adr/0007-gemini-model-catalog-is-discovered-and-policy-filtered.md)
