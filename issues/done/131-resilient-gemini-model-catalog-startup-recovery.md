## What to build

Make the dynamic Gemini catalogue and selected model resilient across app starts. The application stores the last successfully discovered catalogue without credentials, uses it when a later startup discovery fails, and persistently moves a retired stored model selection to the current standard model when the live catalogue shows it is no longer available.

This slice ensures that an ordinary Gemini catalogue change or a temporary startup discovery outage does not leave the writing assistant with an unusable picker or a repeatedly failing saved selection.

## Priority

High

## Type

AFK

## Acceptance criteria

- [x] A successful startup discovery replaces a locally persisted catalogue cache that contains model metadata only and never an API key.
- [x] The cache is scoped to the active credential context so a catalogue fetched for one Gemini API key is not presented as the live catalogue after the user changes credentials.
- [x] If startup discovery fails, the client restores the matching last successful catalogue when one exists and makes clear that it is cached rather than freshly verified.
- [x] If a live startup catalogue is available and the stored selected model is absent from it, the application persistently changes the selection to the catalogue's concrete standard model.
- [x] The automatic startup replacement is communicated once in the interface, including that the prior model is no longer available and the standard model is now selected.
- [x] A valid stored model selection remains untouched when it appears in the current policy-approved live catalogue.
- [x] The catalogue is loaded only at app startup; this slice adds no polling, periodic refresh, or manual refresh control.
- [x] The restored cached catalogue keeps the stable/Preview presentation and standard-model identification required by the picker.

## Offline behavior

- [x] The cached catalogue can supply model-picker metadata without contacting the server when connectivity is unavailable.
- [x] No startup discovery request is sent while the central connectivity/capabilities boundary reports the assistant unavailable.
- [x] No API key, workspace content, chat content, or other user-authored data is added to the cache.
- [x] Cache restoration and server-unavailable startup behavior are tested.

## Existing capabilities

- Inspected libraries and project abstractions: the app already persists assistant settings in browser storage and centralizes online/server availability through its connectivity capability boundary.
- Reusable APIs, components, or utilities: Assistant Settings normalization and persistence, application startup state, accessible transient notice patterns, and connectivity tests.
- Custom logic is necessary because the current settings store persists only the API key and a hardcoded model ID; it has no model-catalogue cache, credential-context separation, or selection-reconciliation behaviour.

## Blocked by

- [130 Dynamic Gemini Model Catalog Picker](130-dynamic-gemini-model-catalog-picker.md)

## Labels

- needs-triage

## Context

- [ADR 0007: Gemini model catalog is discovered and policy-filtered](../../docs/adr/0007-gemini-model-catalog-is-discovered-and-policy-filtered.md)

## Completion

- Added a browser-local model-catalogue cache that stores only normalized model metadata under a credential fingerprint, never the Gemini API key.
- Startup immediately restores the matching cache, then replaces it after successful live discovery. A failed discovery leaves the matching cached picker intact and explains that it is stale.
- A live catalogue reconciles a retired persisted model selection to its concrete standard model and communicates the permanent switch.
- Added cache-isolation, offline restoration, failed-discovery, and retired-selection UI coverage alongside the existing dynamic catalogue tests.
- No blockers remain for this issue. Model-specific provider request fallback remains owned by Issue 132.
