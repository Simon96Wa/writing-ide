# Replace the Global React Complex Tree Mock with Seam Contracts

## Type

AFK

## What to build

Remove the global React Complex Tree interaction emulation from the test harness and replace it with focused semantic Explorer tests plus a small number of real-library Adapter contracts. React Complex Tree remains the owner of generic tree interaction; the application remains the owner of Explorer Entry and workspace rules.

## Acceptance criteria

- [ ] The global setup no longer reimplements React Complex Tree keyboard navigation, focus, rename, or drag-and-drop behavior.
- [ ] The unused standalone React Complex Tree mock removed by #243 does not reappear.
- [ ] Any remaining test double is local to the suite that needs it and exposes only the narrow contract required by that suite.
- [ ] Explorer product-rule tests cover create-target resolution, read-only restrictions, validation, checked context, Favorites, and move eligibility without asserting fake-library implementation details.
- [ ] A small representative contract suite exercises real React Complex Tree wiring for controlled focus, rename, and drag-and-drop callbacks.
- [ ] The test harness no longer reports mock-owned React purity warnings.

## Offline behavior

- [ ] Explorer semantic tests remain local and do not require a server.
- [ ] Sample-workspace read-only behavior remains covered without a network request.
- [ ] The refactor does not alter WorkspaceFileAccess or workspace persistence semantics.

## Existing capabilities

- Inspected libraries and project abstractions: React Complex Tree ControlledTreeEnvironment owns generic rendering and interaction; the Explorer semantic model, create-flow behavior, and WorkspaceFileAccess own product rules.
- Reusable APIs, components, or utilities: existing checked-tree-state, create-flow, Browser WorkspaceFileAccess, and ExplorerPanel tests provide the surviving test seams.
- Custom logic is not necessary for generic interaction because React Complex Tree already provides it; application logic remains only where product semantics differ.

## Recommended LLM reasoning

- Model: gpt-5.6-terra
- Reasoning effort: high

## Blocked by

- #243 - Remove Verified Dead and Test-Only Surfaces.
- #244 - Establish Tiered Vitest Topology and Stable Parallelism.

## Labels

- needs-triage
- explorer
- testing
- react-complex-tree
- refactoring
