## What to build

Replace the hardcoded Gemini model picker with a model catalogue discovered at app startup for the active Gemini API-key context. The picker must expose only policy-approved Gemini text-generation models, separate stable and Preview choices, and visibly identify the newest available stable Flash model as the standard model.

This slice delivers a usable end-to-end dynamic selection path: the app loads the catalogue through its own server, the server validates the selected model against the current catalogue and policy, and Chat uses the selected concrete model ID through the existing Vercel AI SDK Google adapter.

## Priority

High

## Type

AFK

## Acceptance criteria

- [x] On app startup, the client requests the active Gemini model catalogue through an application-owned server endpoint using the same credential resolution rules as assistant requests.
- [x] The server discovers models through the Gemini Developer API and authenticates that discovery with the API-key mechanism; API keys are neither logged nor returned to the client.
- [x] The server returns application-owned catalogue entries rather than raw Gemini API response objects.
- [x] The catalogue policy admits Gemini models with `generateContent` and excludes non-writing specialist categories, including image, embedding, audio, speech, live, and robotics models.
- [x] The policy is based on capabilities and model-category rules, not a manually maintained allowlist of individual Gemini model IDs.
- [x] The server deterministically identifies the newest available stable Flash model as the concrete standard model for this startup catalogue.
- [x] The existing chat model picker renders policy-approved stable models as its main selectable list and marks the standard model clearly.
- [x] Preview and experimental models are selectable but appear in an initially collapsed Preview section and carry a visible Preview designation.
- [x] The persisted and request-level model identifier accepts discovered runtime string IDs instead of a compile-time hardcoded Gemini-model union.
- [x] A chat request with a model ID absent from the current policy-approved catalogue is rejected server-side before it reaches the provider adapter.
- [x] The picker remains the only model selection mechanism; this slice adds no free-form model-ID field.

## Offline behavior

- [x] Model discovery is treated as server-dependent and uses the central `connectivity/capabilities` boundary before requesting the catalogue.
- [x] When assistant connectivity is unavailable, this slice makes no silent discovery request.
- [x] This slice does not cache workspace files, user documents, or API credentials.
- [x] Offline and server-unavailable model-picker behavior is covered by tests using the established connectivity test approach.

## Existing capabilities

- Inspected libraries and project abstractions: `@ai-sdk/google` is the active direct Gemini adapter; it accepts provider model IDs at runtime. The AI SDK provider layer does not supply Gemini model discovery.
- Reusable APIs, components, or utilities: the existing server-side provider seam, app-owned chat request contract, API-key resolution, chat server routing, Assistant Settings store, ChatPanel model picker, and central connectivity-capability boundary.
- Custom logic is necessary because the Google AI SDK adapter intentionally focuses on generation and does not expose a model-discovery catalogue suitable for this product policy. The server must normalize the Gemini Models API response into app-owned catalogue data.

## Blocked by

None - can start immediately.

## Labels

- needs-triage

## Context

- [ADR 0007: Gemini model catalog is discovered and policy-filtered](../../docs/adr/0007-gemini-model-catalog-is-discovered-and-policy-filtered.md)

## Completion

- Added an app-owned Gemini catalogue endpoint and a deep server catalogue module for Gemini discovery, policy filtering, version-aware stable Flash default selection, and credential-fingerprinted request validation.
- The policy deliberately presents only Flash and Pro text models. Lite, image, embedding, audio, live, speech, computer-use, research, and other specialist variants remain hidden even when Gemini reports them as available.
- Preview and experimental Flash/Pro variants are also excluded from the picker by subsequent product decision; the picker has no Preview toggle.
- Replaced the runtime picker input with startup-loaded catalogue entries. Stable models appear first, while Preview models are explicitly marked and initially collapsed.
- Changed persisted model IDs from a closed frontend union to runtime strings while preserving the app-owned chat request shape.
- Updated the chat request contract documentation and added catalogue, endpoint, validation, dynamic-picker, and connectivity-aware test coverage.
- No blockers remain for this issue. The catalogue cache, startup reconciliation, and provider-error fallback remain owned by the follow-up issues.
