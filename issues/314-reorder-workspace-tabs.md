## Parent

- [Split-View Workspace PRD](backlog/split-view-workspace/PRD.md), especially stories 3–4, 8, 12 and 45.

## Type

AFK

## What to build

Let writers arrange workspace tabs in their preferred order by dragging them within a group or to a specific position in the other group. Apply the same behavior to Documents, PDFs, Chat and existing virtual tabs, and restore the arrangement after restart.

## Acceptance criteria

- [x] Drag a tab before or after another tab in the same group; show a clear insertion indicator and preserve the selected tabs, focus and open content. Dropping on itself or cancelling leaves the order unchanged.
- [x] Drag a tab to a specific position in the other group. Existing group drop targets, edge splitting, group collapse and focus behavior continue to work.
- [x] Provide keyboard-accessible tab-menu actions to move a tab left or right within its group, with meaningful disabled or unavailable boundary actions and focus retained on the moved tab.
- [x] Persist and restore each group's tab order, including Chat where applicable, through existing workspace persistence. Existing saved layouts and missing or unavailable tabs restore gracefully; newly opened and closed tabs continue to follow existing placement and lifecycle rules.
- [ ] Preserve Document edits, PDF state, Chat state, preview and save/close safeguards. Cover observable reordering, cross-group placement, keyboard operation and restoration with focused tests; remove only behavior or tests made obsolete by the change.

## Offline behavior

- [x] Reordering and restoring locally available tabs work offline without silent requests or additional workspace-content caching. Existing connectivity and capability boundaries for server-dependent actions remain unchanged.

## Existing capabilities

- Inspected libraries and project abstractions: `react-resizable-panels` 4.11.0 handles group resizing, while Writingi owns tab placement. `EditorPanel` already uses native drag events and tab-menu actions to move tabs between groups.
- Reusable APIs, components, or utilities: existing drag/drop and group transitions, tab context menu, open-tab lifecycle and workspace layout persistence and restoration.
- Custom logic is necessary because the panel library does not order tabs and the current group drop handler excludes the source group. Document tabs currently follow `openTabs` order and Chat is appended separately, so extend the existing ordering and persistence boundaries to include all tab kinds without duplicating document or view state.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

- [#308 Drag tabs between split groups](review/308-drag-tabs-between-split-groups.md)
- [#309 Open Chat as a workspace tab](review/309-open-chat-as-a-workspace-tab.md)

## Implementation notes

- `EditorPanel` extends the existing native drag and group transitions with insertion markers and keyboard menu actions. The existing split layout stores ordered tab IDs, including Chat, and resolves restored document identities without persisting document content. New tabs append and closed tabs are removed from the saved order.
- Changed `app/src/components/EditorPanel.tsx`, `app/src/styles/editor.css`, `app/src/types/layout.ts` and `app/src/__tests__/EditorPanel.test.tsx`. These files also contain unrelated pre-existing or parallel changes that must be preserved.
- Four focused tests pass, including offline restore, placement alongside Chat, keyboard movement, and document identity remapping. The full suite reported 697 passing and one failing test: `keeps the document toolbar in its group when Chat opens and receives focus`. Concurrent toolbar changes unmount and remount the toolbar while Chat's group assignment is initialized; this is outside tab ordering and needs resolution before the full suite can pass. The work remains in the active queue and is not committed.

## Labels

- needs-triage
- layout
- accessibility
