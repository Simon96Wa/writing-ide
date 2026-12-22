# Complete Real React Complex Tree Adapter Contracts

## Parent

- #243 - Project Complexity and Test Suite Refactoring.

## Type

AFK

## What to build

Complete the small real-library contract suite for the Explorer Adapter. React Complex Tree remains responsible for controlled focus, inline rename, and drag-and-drop; the application verifies only that its controlled wiring reaches those library contracts. Retire or reactivate the seven skipped Explorer cases so each surviving behavior has one active owner.

## Acceptance criteria

- [x] A focused contract suite mounts the real `ControlledTreeEnvironment` and verifies the application's controlled-focus wiring.
- [x] The suite verifies that native React Complex Tree rename and drag-and-drop callbacks reach the Explorer Adapter without reimplementing library interaction in a mock.
- [x] Every previously skipped Explorer focus, rename, and drag-and-drop test is either active with a clear product or Adapter owner, or removed together with an equivalent surviving contract.
- [x] No global setup or shared mock emulates React Complex Tree keyboard, focus, rename, or drag-and-drop behavior.
- [x] Focused Explorer Adapter tests, typecheck, lint, and the complete suite pass without React Complex Tree purity warnings.

## Offline behavior

- [x] Contract tests use local fixtures and make no network request.
- [x] The change retains local WorkspaceFileAccess behavior and does not introduce workspace caching.
- [x] Sample-workspace read-only behavior remains covered at its product-rule seam.

## Existing capabilities

- Inspected libraries and project abstractions: React Complex Tree `ControlledTreeEnvironment` owns controlled tree interaction; ADR 0004 assigns generic focus, rename, and drag-and-drop behavior to the library.
- Reusable APIs, components, or utilities: `ExplorerPanel`, the existing real-library contract suite, local test helpers, and the semantic Explorer model provide the required seams.
- Custom logic is not necessary for generic interaction because the library provides it; only the application's Adapter wiring is under test.

## Recommended LLM reasoning

- Model: gpt-5.6-terra
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- explorer
- testing
- react-complex-tree
- reliability

## Implementation notes

- Replaced the generic Tree-only focus check with a focused Explorer Adapter suite that mounts the real library and verifies controlled focus survives active-file rerenders.
- Exercised React Complex Tree's native F2 rename flow through `ExplorerPanel`, asserting that the resulting callback reaches the workspace rename boundary with the restored file extension.
- Replaced the incomplete local drag-state probe with a real `ExplorerPanel` contract. The test drives React Complex Tree's native programmatic keyboard DnD (`Control+Shift+D`, target navigation, `Enter`) and proves that the resulting `onDrop` reaches the workspace `onMoveItem` Adapter with the selected node and destination folder.
- Removed the seven retired Explorer tests that asserted hand-simulated focus, rename, and drop behavior. A surviving real-library rename contract now also proves that an expanded renamed folder and its expanded descendants retain their migrated paths; semantic Explorer tests own the pure validation and migration rules.

## Verification

- `npm.cmd test -- --project=integration src/__tests__/react-complex-tree.contract.test.tsx src/__tests__/ExplorerPanel.test.tsx`
- `npm.cmd run typecheck`
- `npm.cmd run lint`
- `npm.cmd test`

Final verification on 2026-09-14: 4/4 real-library contracts and 8/8 focused `ExplorerPanel` contracts passed; the complete suite passed three consecutive times with 530/530 tests.
