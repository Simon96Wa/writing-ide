# Fix Explorer drag-and-drop target after scrolling

## Type

AFK

## What to build

Ensure that dragging a file or Folder onto a Folder in the Explorer resolves the visible Folder under the pointer as the move target, regardless of the Explorer's vertical scroll position. The move must not be offset by the amount the Explorer has been scrolled.

Keep the existing folder-only drag-and-drop behavior and its workspace move flow unchanged apart from correcting target resolution.

## Acceptance criteria

- [x] With the Explorer scrolled to the top, dragging a file or Folder onto a visible Folder moves it into that Folder.
- [x] With the Explorer scrolled away from the top, dragging a file or Folder onto a visible Folder moves it into that exact Folder under the pointer, rather than an offset Folder.
- [x] The result is correct at middle and lower Explorer scroll positions, including nested visible Folders.
- [x] Existing drag-and-drop restrictions remain intact: drops are folder-only; workspace roots, temporary create placeholders, read-only workspaces, self-drops, descendant drops, and duplicate-name targets remain rejected.
- [x] Automated Explorer regression tests cover drop-target resolution after vertical scrolling without regressing the current successful move flow.

## Offline behavior

- [x] Locally usable parts work without network connectivity or a server.
- [x] Server-dependent actions use the central `connectivity/capabilities` boundary.
- [x] Offline mode triggers no silent requests and does not cache workspace or user data without explicit control.
- [x] Offline, reconnection, and server-unavailable states are tested.

## Existing capabilities

- Inspected libraries and project abstractions: React Complex Tree 2.6.1 owns generic Explorer drag-and-drop interaction; `ExplorerPanel` maps its `DraggingPosition` target into the application move target.
- Reusable APIs, components, or utilities: `resolveFolderDropTargetId`, `validateMoveTarget`, `handleDrop`, the Explorer body scroll container, and the existing `ExplorerPanel` test harness.
- React Complex Tree assessment: its internal `useDraggingPosition` derives the linear row as `(event.clientY - treeContainer.getBoundingClientRect().top) / itemHeight`. An ancestor's scroll offset is already represented by `getBoundingClientRect()`; adding `scrollTop` to `clientY` applies that offset twice. The sectioned Explorer had a second problem: visual section headers and padding occupied space that did not correspond to RCT's fixed-height linear rows.
- The documented `canDragAndDrop`, `canDropOnFolder`, `canDropAt`, and `onDrop` APIs only configure or consume the already-resolved target. `renderTreeContainer` can change markup, but provides no hook to correct the pointer-to-row calculation. The published changelog/current SDK research did not identify an upstream scroll-offset fix suitable for 2.6.1.
- Custom layout is necessary because: in the sectioned Explorer, render the Files and Directories headers outside the RCT tree containers, then give each section its own RCT tree with only equally high filesystem rows. This retains the existing folder-only DnD behavior and workspace move flow without migrating to Headless Tree.

## Research references

- React Complex Tree drag-and-drop guide: https://rct.lukasbach.com/docs/guides/drag-and-drop/
- React Complex Tree renderer hooks: https://rct.lukasbach.com/docs/guides/rendering
- React Complex Tree changelog: https://rct.lukasbach.com/docs/changelog/
- Local inspected implementation: `app/node_modules/react-complex-tree/src/drag/useDraggingPosition.ts` (`getHoveringPosition`)

## Blocked by

None - completed.

## Implementation notes

Reworked 2026-08-25 after manual follow-up.

### Key decisions

- Removed the `clientY + scrollTop` capture-time mutation; the browser's tree bounding rectangle already includes ancestor scrolling.
- In the multi-entry Explorer, Files and Directories each now render their own RCT tree container. Section chrome, whitespace, and Favorites are outside the measured row region, so RCT sees only its fixed-height file/folder rows.
- Kept the existing application-level validation and move flow unchanged, including moves from a File Entry into a Directory.

### Files changed

- `app/src/components/ExplorerPanel.tsx`
- `app/src/__tests__/ExplorerPanel.test.tsx`
- `app/src/setupTests.ts`
- `app/src/styles/explorer.css`

### Earlier verification (superseded)

- `npm run test` — passed (535 passed, 1 skipped, 9 todo)
- `npm run typecheck` — passed

### Current verification

- Focused Explorer suite: 79 passed.
- `npm run typecheck`: passed.
- `npm run build`: passed.
- Full `npm run test`: 540 passed; 7 unrelated App onboarding failures originate in the concurrent Favorites/restore worktree changes.
- The in-app browser was unavailable in this environment, so visual verification must be performed locally.
- Manual local verification confirmed the corrected Explorer behavior.

### Blockers or notes for next iteration

- None.

## Labels

- needs-triage
- bug
- explorer
