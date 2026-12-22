## Parent

- [issues/095-explorer-context-menu-delete.md](../095-explorer-context-menu-delete.md)

## What to build

Add a right-click context menu for open editor tabs so tab management actions are available directly from the tab strip.

The interaction should feel consistent with the existing Explorer context-menu pattern, but it applies to editor tabs instead of tree rows.

## Acceptance criteria

- [x] Right-clicking an open editor tab opens a context menu anchored to that tab.
- [x] The context menu offers exactly these actions:
  - `Close`
  - `Close Others`
  - `Close All`
- [x] Choosing `Close` closes only the clicked tab.
- [x] Choosing `Close Others` closes every other open tab and keeps the clicked tab open and active.
- [x] Choosing `Close All` closes all open tabs and returns the editor to a safe empty state.
- [x] Opening the menu via right-click updates tab focus/selection in a sensible way so the user has clear context for which tab the actions apply to.
- [x] If the clicked tab has unsaved state or pending editor state, the close behavior follows the app's existing tab-closing rules instead of bypassing them.
- [x] Keyboard navigation and normal left-click tab switching continue to behave as before.
- [x] The tab context menu styling and interaction model are visually aligned with the Explorer context menu.

## Why this matters

- It matches common IDE tab behavior more closely.
- It makes tab cleanup faster when several documents are open.
- It keeps a familiar context-menu interaction consistent across the app.

## Implementation Notes

- Reuse the existing context-menu primitives from the Explorer flow where practical instead of introducing a second menu system.
- Keep the tab actions scoped to open-editor state only. They should not mutate Explorer selection or checked-file state unless existing close-tab behavior already does so.
- Define the clicked-tab targeting explicitly so `Close Others` is deterministic even if another tab was active before the right-click.
- Preserve any existing safeguards around dirty tabs, unsaved drafts, or transient editor state.
- If there is currently no shared tab-close action layer, consider extracting one so close button clicks and context-menu actions use the same code paths.

## Out of scope

- Reordering tabs with drag and drop
- Pin tabs
- Split editors
- Additional actions such as `Reveal in Explorer`, `Rename`, or `Duplicate`

## Implementation summary

- Added a right-click context menu on editor tabs with `Close`, `Close Others`, and `Close All`.
- Routed the context-menu actions through the same close flows as the rest of the editor tab logic.
- Extended the unsaved-changes confirmation flow so multi-tab close actions keep the existing safeguards.
- Added focused editor-panel coverage for menu opening, action routing, and multi-tab dirty-state confirmation.

## Files changed

- `app/src/App.tsx`
- `app/src/components/EditorPanel.tsx`
- `app/src/__tests__/EditorPanel.test.tsx`
- `issues/done/111-editor-tab-context-menu-close-actions.md`

## Verification

- `npm.cmd run test -- src/__tests__/EditorPanel.test.tsx`
- `npm.cmd run typecheck`

## Related

- [issues/095-explorer-context-menu-delete.md](../095-explorer-context-menu-delete.md)
