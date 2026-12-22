# Adopt the Settings External-Store Seam and Simplify Connectivity

## Type

AFK

## What to build

Consume Assistant Settings through React's external-store seam and expose only meaningful connectivity distinctions. Preserve local settings behavior, server-discovered model selection, and the central capability gate while removing the application-side Settings mirror and duplicate availability state.

## Acceptance criteria

- [x] The application consumes Assistant Settings through the Store's React external-store subscription contract rather than manually mirroring subscription updates into local state.
- [x] Settings hydration, save, dialog behavior, API-key availability, and server-discovered Gemini model selection retain current observable behavior.
- [x] Connectivity exposes only capability distinctions with distinct production consumers and behavior.
- [x] Assistant and Project Feedback availability continue to use the central connectivity capability and preserve existing offline, reconnection, and server-unavailable messages.
- [x] PWA and application tests retain representative availability wiring while detailed capability matrices remain at the connectivity Module seam.
- [x] The change resolves related lifecycle warnings in touched Modules without suppressing lint rules.

## Offline behavior

- [ ] Assistant Settings remain locally readable and writable according to the existing browser-storage behavior.
- [ ] Offline and server-unavailable state continue to disable only server-dependent features and issue no silent request.
- [ ] No API key, workspace content, or feedback data is newly cached or sent.

## Existing capabilities

- Inspected libraries and project abstractions: React external-store subscriptions, assistantSettingsStore, the server-discovered model catalog, and connectivity/capabilities already provide the required Seams.
- Reusable APIs, components, or utilities: existing Settings dialog, Settings Store tests, model-catalog behavior, and connectivity tests provide the target contracts.
- Custom logic is not necessary for a second Settings synchronization layer or duplicated availability flags.

## Recommended LLM reasoning

- Model: gpt-5.6-terra
- Reasoning effort: medium

## Blocked by

- #243 - Remove Verified Dead and Test-Only Surfaces.

## Labels

- needs-triage
- settings
- connectivity
- react
- refactoring

## Implementation notes

- Replaced App's manual Assistant Settings subscription and local mirror with React's `useSyncExternalStore`; the existing Store remains responsible for hydration and persistence.
- Collapsed identical Assistant and Project Feedback availability flags into one `ConnectivityState.isAvailable` capability. Offline and server-unavailable messages, reconnection notice, and both consumer gates remain unchanged.
- Updated connectivity seam coverage and representative App wiring fixtures.

## Files changed

- `app/src/App.tsx`
- `app/src/connectivity/capabilities.ts`
- `app/src/connectivity/capabilities.test.ts`
- `app/src/__tests__/App.test.tsx`
- `app/src/__tests__/App.chat-loading.integration.test.tsx`

## Verification

- `npm.cmd exec vitest -- run --project=node src/connectivity/capabilities.test.ts`
- `npm.cmd exec vitest -- run --project=integration src/__tests__/App.test.tsx src/__tests__/App.chat-loading.integration.test.tsx`
- `npm.cmd run typecheck`
- `npm.cmd run test`
