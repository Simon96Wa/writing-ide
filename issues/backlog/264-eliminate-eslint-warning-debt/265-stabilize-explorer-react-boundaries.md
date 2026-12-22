# Stabilize Explorer React Boundaries

## Parent

- #264 - Eliminate ESLint Warning Debt.

## Type

AFK

## What to build

Remove all 17 ESLint warnings from the Explorer component boundary while preserving the multi-entry Explorer model and React Complex Tree ownership. Replace stale or render-sensitive synchronization with semantic state, stable reactive inputs, and cohesive non-component modules so focus, expansion, creation, rename, move, delete, checked context, Favorites, and sample-workspace restrictions remain observable through their established contracts.

## Acceptance criteria

- [ ] The Explorer component boundary emits zero ESLint warnings, including Fast Refresh, Hook dependency, Effect state-transition, and Ref diagnostics.
- [ ] React Complex Tree remains responsible for generic focus, expansion, inline rename, keyboard interaction, and drag-and-drop; no local interaction emulator is introduced.
- [ ] Explorer Entry, Directory, File Entry, Folder, Favorite, checked-context, expansion migration, validation, and read-only behavior remain unchanged.
- [ ] Non-component exports are moved only to cohesive Explorer Modules and obsolete helpers, state, fixtures, or tests exposed by the cleanup are removed.
- [ ] No lint rule is disabled or suppressed, and no artificial async deferral is added solely to silence a diagnostic.
- [ ] Focused semantic Explorer tests, real-library Adapter contracts, typecheck, and the scoped lint command pass.

## Offline behavior

- [ ] Local Directory and File Entry interaction remains usable without network connectivity.
- [ ] Server-dependent actions continue to use the central `connectivity/capabilities` boundary.
- [ ] Offline mode triggers no silent request and creates no workspace or user-data cache.
- [ ] Sample-workspace and unavailable-handle behavior remain covered by existing tests.

## Existing capabilities

- Inspected libraries and project abstractions: React Complex Tree controlled environments, ADR 0004, the Explorer semantic model, checked-tree state, working-set model, and WorkspaceFileAccess boundaries.
- Reusable APIs, components, or utilities: semantic Explorer helpers, controlled `viewState`, expansion persistence helpers, real-library Adapter contracts, and Browser WorkspaceFileAccess tests.
- Custom logic is necessary because product-specific Explorer semantics and persisted expansion state remain application-owned even though generic tree interaction is library-owned.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- explorer
- react
- lint
- refactoring

