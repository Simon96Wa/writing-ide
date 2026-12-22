## What to build

Show the full path of an item as a tooltip when the user hovers an entry in the document tree, for both files and folders.

At the same time, standardize tooltip behavior globally so that tooltips never appear immediately. Every tooltip in the app should open only after a 500 ms hover delay.

## Acceptance criteria

- [x] Hovering a file row in the document tree shows a tooltip with the full path of that file.
- [x] Hovering a folder row in the document tree shows a tooltip with the full path of that folder.
- [x] The tooltip content uses the full path, not only the visible label of the tree item.
- [x] Tree-item tooltips appear only after the pointer has remained over the item for 500 ms.
- [x] Moving the pointer away before 500 ms prevents the tooltip from opening.
- [x] The 500 ms open delay is applied consistently to all tooltips in the app, not only in the document tree.
- [x] Existing tooltip positioning, styling, and dismissal behavior remain unchanged unless needed for the new delay behavior.
- [x] Keyboard navigation and non-tooltip hover interactions in the document tree remain unchanged.

## Why this matters

- Deeply nested files and folders are easier to distinguish when the full path is visible on hover.
- A consistent delay avoids noisy instant tooltips and makes hover behavior feel calmer across the app.
- Defining one shared tooltip timing rule reduces UI inconsistency and avoids one-off implementations.

## Implementation Notes

- Reuse the existing tooltip system if one already exists instead of introducing a document-tree-specific tooltip implementation.
- Prefer one shared tooltip delay configuration or wrapper so the 500 ms behavior is enforced centrally.
- Keep the Explorer integration responsible only for providing the correct full-path content for the hovered item.
- Ensure the full path reflects the current workspace tree state, including nested folders.
- If the tree row already contains truncated labels or other hover affordances, make sure the tooltip does not interfere with existing row actions.

## Out of scope

- Showing additional metadata such as file size, modified date, or item type in the tooltip
- Changing tooltip styling, animation, or placement beyond what is required for the delay behavior
- Adding persistent path labels directly into the document tree rows

## Related

- [issues/done/056-explorer-folder-context-menu-create.md](056-explorer-folder-context-menu-create.md)
- [issues/095-explorer-context-menu-delete.md](../095-explorer-context-menu-delete.md)

## What was done

- Added Explorer row tooltips that show the full tree path for both files and folders.
- Reworked the tree-row layout so path tooltips are not clipped by label ellipsis or row overflow behavior.
- Replaced the previous CSS pseudo-element tooltip rendering with a shared global tooltip overlay rendered via portal on `document.body`.
- Kept the tooltip open delay centralized at `500 ms` for the whole app, including Explorer, editor, chat, and menu-bar hover affordances.
- Added regression coverage for Explorer path tooltips and for the global tooltip layer delay and portal rendering.

## Key decisions

- Moved tooltip rendering into a global overlay layer instead of trying to keep pseudo-element tooltips alive inside panel overflow contexts.
- Kept the existing `data-tooltip` API across the app so existing tooltip call sites did not need to be rewritten to a new component interface.
- Scoped Explorer-specific logic to supplying full-path content only, while the delay and layering behavior are enforced centrally.

## Files changed

- `app/src/components/ExplorerPanel.tsx`
- `app/src/components/GlobalTooltipLayer.tsx`
- `app/src/styles/base.css`
- `app/src/styles/explorer.css`
- `app/src/App.tsx`
- `app/src/__tests__/ExplorerPanel.test.tsx`
- `app/src/__tests__/GlobalTooltipLayer.test.tsx`
- `issues/done/096-explorer-tooltip-full-path-and-global-tooltip-delay.md`

## Verification

- `npm.cmd run test -- --run src/__tests__/ExplorerPanel.test.tsx`
- `npm.cmd run test -- --run src/__tests__/GlobalTooltipLayer.test.tsx src/__tests__/ExplorerPanel.test.tsx`

## Notes

- The final implementation intentionally goes beyond a pure CSS tooltip delay because panel separators and overflow contexts were clipping tooltips. The shared portal-based overlay fixes that globally while preserving the existing tooltip authoring pattern.
