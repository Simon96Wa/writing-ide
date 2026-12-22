# Align Explorer Tests with Semantic Explorer Modules

## Type

AFK

## What to build

Move Explorer regression coverage to the semantic Explorer Modules established by the existing working-set and mutation tickets. Retain a thin ExplorerPanel Adapter suite for the real React Complex Tree integration and remove test cases whose only assertion is the behavior of a test double or renderer implementation.

## Acceptance criteria

- [ ] Explorer Entry working-set and mutation behavior is covered at the Modules established by #184 and #185.
- [ ] Focused semantic tests cover create, rename, move, delete, validation, mutation eligibility, checked context, Favorites, and sample-workspace restrictions.
- [ ] ExplorerPanel tests cover observable React Complex Tree Adapter wiring, rendering, accessibility, and representative interaction contracts only.
- [ ] Tests that merely prove fake keyboard, focus, rename, or drag-and-drop implementation details are removed.
- [ ] Directory and File Entry behavior remains distinct and retains the multi-entry model required by ADR 0010.
- [ ] The Explorer suite and relevant application tracers retain current writer-visible behavior with a smaller runtime and test surface.

## Offline behavior

- [ ] Create, rename, move, delete, refresh, checked context, and Favorite behavior remain local through WorkspaceFileAccess.
- [ ] Sample-workspace restrictions continue to avoid network requests.
- [ ] Unavailable handles retain visible local error and cleanup behavior.

## Existing capabilities

- Inspected libraries and project abstractions: #184 defines the Explorer Entry working set, #185 defines semantic Explorer mutations, React Complex Tree remains the rendering Adapter, and WorkspaceFileAccess remains the I/O Interface.
- Reusable APIs, components, or utilities: checked-tree state, create-flow logic, validation helpers, Browser WorkspaceFileAccess tests, and the focused RCT contracts from #245 provide the target seams.
- Custom logic is not necessary for generic tree interaction; semantic Explorer rules remain application-owned.

## Recommended LLM reasoning

- Model: gpt-5.6-terra
- Reasoning effort: high

## Blocked by

- #185 - Concentrate Explorer-item mutations in the semantic Explorer Module.
- #245 - Replace the Global React Complex Tree Mock with Seam Contracts.

## Labels

- needs-triage
- explorer
- testing
- architecture
- refactoring

## Implementation update

- Key decisions: extracted Explorer item traversal, create-target resolution, naming, collision, and move-eligibility rules into a node-safe semantic module; retained React Complex Tree mapping and visible interaction checks in `ExplorerPanel`.
- Files changed: `app/src/utils/explorer-semantic-model.ts`, `app/src/utils/explorer-semantic-model.test.ts`, `app/src/utils/explorer-create-flow.ts`, `app/src/components/ExplorerPanel.tsx`, and `app/src/__tests__/ExplorerPanel.test.tsx`.
- Notes: removed panel tests that asserted React Complex Tree data-shape implementation details. Focused semantic tests now cover create targeting, validation, rename collisions, move eligibility, and Directory-versus-File Entry creation restrictions. Full tests and typecheck pass.
