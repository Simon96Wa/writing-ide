# Onboarding von Panel-Layout und lokaler Persistenz entkoppeln

## Type

AFK

## What to build

Make onboarding a derived, in-memory workspace mode rather than a persisted user preference. When no workspace root is stored, the app opens the sample workspace automatically. When a workspace root is available, onboarding opens only through the explicit `Onboarding & Help` action.

Opening or closing onboarding must leave the user's current panel visibility and the persisted panel layout untouched. Remove the obsolete persisted onboarding-active and onboarding-dismissed state, its storage keys, and all code and tests that only exist to support it. Existing workspace switching and unsaved-changes protection must continue to work.

## Acceptance criteria

- [x] With no stored workspace root, the sample workspace/onboarding opens automatically on app startup.
- [x] With a stored workspace root, app startup restores the real workspace and does not enter onboarding automatically.
- [x] The explicit `Onboarding & Help` action opens onboarding regardless of whether a real workspace is currently available.
- [x] Opening or closing onboarding does not reset, overwrite, or otherwise alter the current panel layout in memory or under `ai-writing-ide:panel-layout`.
- [x] `ai-writing-ide:onboarding-active` and `ai-writing-ide:onboarding-dismissed`, their load/save helpers, and their application call sites are removed.
- [x] Tests cover automatic onboarding without a workspace root, explicit onboarding with a workspace root, and preservation of a non-default panel layout across opening and closing onboarding.
- [x] Obsolete onboarding-dismissal tests and related implementation code are removed or replaced; existing workspace restoration, folder selection, and unsaved-changes flows remain covered.

## Offline behavior

- [x] Automatic and explicit onboarding remain usable without network connectivity or a server.
- [x] The change introduces no request outside the existing `connectivity/capabilities` boundary.
- [x] No workspace or user-authored data is cached, read, or deleted as part of onboarding state.
- [x] Offline startup and workspace-unavailable fallback behavior remain covered by automated tests.

## Existing capabilities

- Inspected libraries and project abstractions: React state in `src/App.tsx`, `src/types/layout.ts` local-storage helpers, browser workspace access, and sample-workspace snapshots in `src/onboarding/sample-workspace.ts`.
- Reusable APIs, components, or utilities: `loadWorkspaceRoot`, `createSampleWorkspaceSnapshot`, existing `showSampleWorkspace`/real-workspace flows, and the App test harness.
- Custom logic is unnecessary: the existing workspace-root state already supplies the sole persistence signal required to derive automatic onboarding.

## Blocked by

None - can start immediately.

## Labels

- needs-triage

## Context

- [109 Onboarding document-tree open-folder CTA](done/109-onboarding-document-tree-open-folder-cta.md)
- [109 Home entry resets panel layout](done/109-home-entry-resets-panel-layout.md)
- [ADR 0005: Explicit real and sample workspace modes](../docs/adr/0005-explicit-real-and-sample-workspace-modes.md)

## Completed

- Key decisions: derive automatic onboarding solely from the absence of a stored workspace root; keep explicit onboarding and its close action in memory only; show all three panels temporarily while onboarding is active, then restore the prior panel view from memory without saving either transition.
- Files changed: `app/src/App.tsx`, `app/src/types/layout.ts`, and `app/src/__tests__/App.test.tsx`.
- Tests: `npm.cmd run test` (490 passed, 1 skipped) and `npm.cmd run typecheck` passed.
- Notes: no blockers. The full suite continues to cover workspace restoration, folder selection, unsaved-change protection, and offline fallback behavior.
