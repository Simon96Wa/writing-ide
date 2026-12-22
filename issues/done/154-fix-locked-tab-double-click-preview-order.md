# Fehler beim Sperren eines Explorer-Tabs per Doppelklick beheben

## Type

AFK

## What to build

Investigate and repair the failing App integration flow for opening a file as a locked tab through an Explorer double-click. With an existing preview tab open, double-clicking a second file must turn the second file into a locked tab and retain the original file as the last preview tab. The behavior must remain correct with the Explorer's delayed preview-open interaction and must not disturb tab-limit replacement, tab persistence, or normal single-click preview opening.

## Acceptance criteria

- [x] The current failing test `opens a locked tab on double click and keeps the preview as the last tab` is reproduced and passes after the repair.
- [x] A double-click in the Explorer opens the target as a locked tab without replacing the existing preview tab.
- [x] The existing preview tab remains the final tab in the editor-tab order after the double-click.
- [x] A normal Explorer click still opens a file as a preview tab after its intentional delay.
- [x] The delayed preview action cannot race a double-click and change the intended locked-tab result.
- [x] Existing maximum-tab replacement and locked-tab persistence coverage remains green.
- [x] The full automated test suite and type check pass.

## Offline behavior

- [x] Explorer tab opening and tab ordering work without network connectivity or a server.
- [x] The repair introduces no request outside the existing `connectivity/capabilities` boundary.
- [x] No workspace or user-authored data is cached, read, or deleted by the tab-opening behavior.
- [x] The repaired Explorer interaction is covered by automated tests without a server.

## Existing capabilities

- Inspected libraries and project abstractions: React Testing Library/App integration harness in `src/__tests__/App.test.tsx`, Explorer interaction in `src/components/ExplorerPanel.tsx`, and tab state in `src/App.tsx`.
- Reusable APIs, components, or utilities: `ExplorerPanel`'s `onOpenFile(node, 'preview' | 'locked')` contract, `pendingOpenTimeoutsRef`, `MAX_TABS`, and existing tab persistence tests.
- Custom logic is likely unnecessary: the current preview/locked opening contract already owns the behavior; the investigation should correct its event ordering or state transition rather than introduce a parallel tab-opening path.

## Blocked by

None - can start immediately.

## Labels

- needs-triage

## Context

- The full suite previously reported `src/__tests__/App.test.tsx` line 3150: expected two tabs, received one for this double-click scenario.
- [ADR 0004: React Complex Tree for Explorer interaction](../docs/adr/0004-react-complex-tree-for-explorer-interaction.md)

## Work in this run

- Key decision: track delayed preview-open timers by file ID. A double-click now cancels only the target file's delayed preview, allowing an earlier file's preview to complete and remain last while the target opens locked.
- Files changed: `app/src/components/ExplorerPanel.tsx` replaces the single pending timer with a per-file timer map; `app/src/__tests__/ExplorerPanel.test.tsx` covers the immediate preview-then-double-click race; this issue file records completion.
- Verification: the App integration tracer test and the Explorer race test pass; `npm.cmd run test` (36 passed files, 1 skipped; 490 passed tests, 1 skipped, 9 todo) and `npm.cmd run typecheck` pass. A transient, unrelated onboarding-layout failure in the first suite run passed in isolation and on the clean rerun.
- Blockers/next iteration: none. The tab-limit replacement and locked-tab persistence tests remain green in the full suite.
