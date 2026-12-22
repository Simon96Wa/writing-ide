# Stabilize Asynchronous Application and Editor Integration Tests

## Type

AFK

## What to build

Make application and Editor integration tests deterministic under the approved bounded-parallel topology. Resolve unawaited React updates, Suspense and `act` warnings, and timing-sensitive waits by expressing the observable settled behavior rather than by increasing timeouts or serializing unrelated tests.

## Acceptance criteria

- [x] The known Editor suggestion acceptance workflow completes without React `act` or Suspense warnings.
- [x] Application restoration and panel workflows do not depend on incidental scheduling, one-second waits, or cross-suite execution order.
- [x] Focused tests use explicit user-visible settled states and controlled timers where time is part of the product contract.
- [x] No blanket timeout increase or global serial fallback is introduced.
- [x] The affected suites pass repeatedly under the bounded worker configuration from #244.
- [x] The complete suite passes three consecutive runs without an application, editor, or chat-seam timing failure caused by this test topology.

## Offline behavior

- [x] Offline and server-unavailable states remain tested through explicit capability state rather than timing delays.
- [x] Test stabilization does not create live network requests or persist data beyond existing fixtures.

## Existing capabilities

- Inspected libraries and project abstractions: React Testing Library user-visible waits, Vitest fake timers, existing capability fakes, and current editor suggestion workflows provide the required test primitives.
- Reusable APIs, components, or utilities: existing editor suggestion, application restoration, and provider-backed integration tests remain the behavior contracts.
- Custom logic is not necessary; the slice removes scheduler assumptions from tests rather than adding a new synchronization layer.

## Recommended LLM reasoning

- Model: gpt-5.6-terra
- Reasoning effort: high

## Blocked by

- #244 - Establish Tiered Vitest Topology and Stable Parallelism.

## Labels

- needs-triage
- testing
- editor
- application-shell
- reliability

## Implementation notes (2026-09-12)

- Strengthened the Editor suggestion-acceptance tracer to wait until both the accepted text is visible and the suggestion detail dialog has unmounted, so cleanup cannot race a pending review update.
- Updated application create and rename tracers to submit the real React Complex Tree rename form instead of relying on the retired global mock's Enter-key behavior. The create, dirty-save-before-rename, and document-rename flows now pass as focused integration tests.
- Replaced mock-only tree item test IDs with rendered-button assertions for the coalesced Directory, File Entry, and Favorite workflows.
- #247 removed the obsolete broad Explorer interaction matrix and retained only narrow application-composition tracers. The complete suite and typecheck now pass under the bounded worker configuration.
