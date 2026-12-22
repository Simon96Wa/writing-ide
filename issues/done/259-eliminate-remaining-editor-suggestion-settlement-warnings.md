# Eliminate Remaining Editor Suggestion Settlement Warnings

## Parent

- #243 - Project Complexity and Test Suite Refactoring.

## Type

AFK

## What to build

Stabilize the remaining Editor suggestion-acceptance tracer so its assertions complete only after the accepted text and suggestion-review cleanup have visibly settled. Preserve the existing Bubble Rewrite Request, Locked Range, and suggestion-review behavior without raising global timeouts or serializing unrelated tests.

## Acceptance criteria

- [x] The edited green-suggestion acceptance workflow completes without React `act` or Suspense warnings.
- [x] The test awaits user-visible settled behavior rather than implementation timing, arbitrary delays, or unawaited asynchronous work.
- [x] The workflow retains its existing acceptance, cleanup, and editor-content assertions.
- [x] No blanket timeout increase, global serial fallback, or production synchronization workaround is introduced.
- [x] The focused Editor suite and three consecutive complete-suite runs pass without application, editor, or chat-seam timing failures caused by this workflow.

## Offline behavior

- [x] The test uses the existing local suggestion fixtures and creates no live assistant request.
- [x] Offline and unavailable capability behavior remains covered through the central capability seam.
- [x] The change does not persist suggestion data beyond existing test fixtures.

## Existing capabilities

- Inspected libraries and project abstractions: React Testing Library user-visible waits, React async `act`, Vitest timers, and existing Editor suggestion workflows provide the synchronization primitives.
- Reusable APIs, components, or utilities: the existing edited green-suggestion acceptance tracer and suggestion review UI provide the behavior contract.
- Custom logic is not necessary; the slice removes test scheduling assumptions rather than adding a synchronization layer.

## Recommended LLM reasoning

- Model: gpt-5.6-terra
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- editor
- testing
- reliability
- react

## Implementation notes (2026-09-13)

- Replaced the direct click on the editable green replacement field with the existing user-level click on its paired delete-side suggestion. This settles the active Suggestion review through the same writer-visible route used by the rest of the suite.
- After Accept all, the tracer now waits for the accepted text, the suggestion-detail dialog to unmount, and the open suggestion collection to be empty. It keeps the existing accepted-content callback assertion.
- Changed files: `app/src/__tests__/EditorPanel.test.tsx`.
- Verification: focused tracer, focused Editor suite, three complete-suite runs, and `npm.cmd --prefix app run typecheck` pass. The existing Vite native-config import-extension advisory remains unrelated.
- Blockers: none.
