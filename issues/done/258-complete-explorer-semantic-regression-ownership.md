# Complete Explorer Semantic Regression Ownership

## Parent

- #243 - Project Complexity and Test Suite Refactoring.

## Type

AFK

## What to build

Complete the semantic Explorer regression surface after the real React Complex Tree contracts are in place. The semantic Explorer modules own File Entry, Directory, Folder, Favorite, checked-context, validation, and mutation rules; `ExplorerPanel` retains only observable Adapter, rendering, accessibility, and representative interaction coverage.

## Acceptance criteria

- [x] Focused semantic tests cover create, rename, move, delete, validation, mutation eligibility, checked context, Favorites, unavailable handles, and sample-workspace restrictions.
- [x] Directory and File Entry behavior remains distinct and preserves the multi-entry Explorer model.
- [x] ExplorerPanel tests retain only rendering, accessibility, real-library Adapter wiring, and representative writer-visible interactions.
- [x] Tests that duplicate React Complex Tree behavior or assert renderer implementation details are removed with their obsolete fixtures, mocks, and helpers.
- [x] No Explorer test remains skipped without an active, documented purpose.
- [x] Focused semantic and Adapter suites record their runtime and pass with typecheck, lint, and the complete suite.

## Offline behavior

- [x] Create, rename, move, delete, refresh, checked-context, and Favorite behavior remain local through WorkspaceFileAccess.
- [x] Sample-workspace restrictions trigger no network request.
- [x] Handle failures retain visible local error and cleanup behavior.

## Existing capabilities

- Inspected libraries and project abstractions: ADR 0004 assigns generic tree interaction to React Complex Tree; #184 and #185 established the Explorer Entry working set and semantic mutation direction.
- Reusable APIs, components, or utilities: `explorer-semantic-model`, checked-tree state, create-flow logic, validation helpers, Browser WorkspaceFileAccess tests, and the contracts from #257.
- Custom logic is necessary only for product-specific Explorer semantics; generic tree behavior remains library-owned.

## Recommended LLM reasoning

- Model: gpt-5.6-terra
- Reasoning effort: high

## Blocked by

- #257 - Complete Real React Complex Tree Adapter Contracts.

## Labels

- needs-triage
- explorer
- testing
- architecture
- refactoring

## Implementation update

- Moved the remaining product-only Favorite eligibility and File Entry mutation/move exclusions into `explorer-semantic-model`; checked-context tests now also prove shared Document identity behavior.
- Moved destination-name collision validation and expanded-folder path migration out of `ExplorerPanel` into `explorer-semantic-model`. Focused semantic tests cover both the writer-visible collision message and exact path-prefix migration, including unrelated lookalike prefixes.
- Reduced `ExplorerPanel.test.tsx` from renderer and mock-detail coverage to eight observable contracts: accessible tree rendering, representative opening and checked context, Files/Directories sections, Favorites, local failure cleanup, sample read-only rendering, and restoration state.
- Retained the independent real React Complex Tree contract suite for controlled focus, inline rename, and drag-and-drop. The rename contract additionally verifies persisted expansion migration through the Adapter; Browser `WorkspaceFileAccess` tests continue to own local mutations, unavailable handles, refresh, and persistent Favorite behavior.

## Verification

- `npm.cmd test -- --project=node src/utils/explorer-semantic-model.test.ts src/utils/explorer-checked-tree-state.test.ts src/utils/explorer-working-set.test.ts` — 3 files, 22 tests, 0.96 s.
- `npm.cmd test -- --project=integration src/__tests__/ExplorerPanel.test.tsx src/__tests__/react-complex-tree.contract.test.tsx` — 2 files, 12 tests, 6.45 s.
- `npm.cmd run typecheck`
- `npm.cmd run lint`
- `npm.cmd test` — three consecutive passes, 51 files / 530 tests, mean 92.58 s.
