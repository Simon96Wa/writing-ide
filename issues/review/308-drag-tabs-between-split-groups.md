## Parent

- [Split-View Workspace PRD](../backlog/split-view-workspace/PRD.md), especially stories 8–10, 12–14 and 52.

## Type

AFK

## What to build

Let a writer drag a tab between the existing two content groups or to a visible edge drop zone to create a group when only one exists. Reuse the group transitions and accessible tab actions established by the document split, and preserve the tab's underlying Document and state.

## Acceptance criteria

- [x] While dragging a tab, narrow left and right edge targets clearly indicate where a new split can be created; dropping creates at most a second group.
- [x] A tab can be dropped into the other existing group's tab bar. If its former group becomes empty, that group closes and focus and remaining content stay usable.
- [x] Keyboard and non-drag tab-menu alternatives remain available for creating a split and moving a tab to an existing group; cancelled or invalid drops leave the workspace unchanged.
- [x] Moving a dirty Document or PDF does not lose edits, duplicate its model, bypass save/close protections or interrupt existing source navigation. The resulting arrangement follows the existing restoration behavior.
- [x] Add focused coverage of the application-owned drag outcomes and accessible alternative; remove any superseded interaction logic or tests.

## Offline behavior

- [x] Dragging, tab movement and restoration work without network access; they make no silent requests or workspace-content cache entries.
- [x] Keep existing connectivity/capabilities gating for unrelated server-dependent operations.
- [x] Verify the local movement path offline and preserve existing reconnection/server-unavailable behavior without duplicating unrelated tests.

## Existing capabilities

- Inspected libraries and project abstractions: `react-complex-tree` 2.6.1 supplies the Explorer's tree-specific drag interaction; `react-resizable-panels` 4.11.0 supplies resizing, not tab movement. Assess their documented interfaces and existing use before choosing a drag implementation.
- Reusable APIs, components, or utilities: the tab-group transitions, menu actions, focus and persistence added by issue 307, and existing Explorer drag conventions where behavior genuinely matches.
- Custom logic is necessary because assigning tabs to groups and interpreting edge drop zones are Writingi workspace behavior; avoid duplicating Explorer tree semantics or introducing a drag abstraction without a demonstrated need.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

- [#307 Open Documents in two tab groups](307-open-documents-in-two-tab-groups.md)

## Implementation notes

- EditorPanel uses native drag events and stores only the dragged tab ID. Explorer drag actions require tree items and the panel separator only resizes groups. Both the tab menu and valid drops use the same move, pin, select and focus path.
- A left split assigns the other tabs to the right group. The existing group normalization removes empty groups. Document and PDF views retain their keys, models, source navigation and save/close handlers. Only layout metadata uses the existing local persistence path.
- Changed app/src/components/EditorPanel.tsx, app/src/styles/editor.css and app/src/__tests__/EditorPanel.test.tsx. Extended keyboard and offline restoration coverage with cancellation, same-group rejection, edge splitting, group collapse and focus.
- All 697 tests passed. Typecheck and lint passed (71 warnings). No blockers.

## Labels

- needs-triage
- layout
- accessibility
