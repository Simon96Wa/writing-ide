# Checkbox und Stern in Explorer-Zeilen bedarfsabhängig einblenden

## Type

AFK - bitte höher priorisieren.

## What to build

Reduce visual noise in Explorer file rows by showing an eligible file's checkbox and Favorite star only while its row is hovered. A checked checkbox and an active Favorite star remain continuously visible, so writers can always recognize and change active context and Favorite state. Existing pointer, keyboard, and context-menu interactions continue to work unchanged.

## Acceptance criteria

- [x] For an eligible, unchecked and non-Favorite file, both the checkbox and Favorite star become visible when its Explorer row is hovered and are hidden again when the hover ends.
- [x] A checked file keeps its checkbox visible without hover, and unchecking it returns the checkbox to hover-only visibility.
- [x] A Favorite keeps its active star visible without hover, and removing it from Favorites returns the star to hover-only visibility.
- [x] Hovering or revealing the controls does not change row layout, file opening, checked-context behavior, Favorite behavior, keyboard access, or the existing context-menu actions.
- [x] Folders, Directories, placeholder rows, and ineligible files retain their current controls and do not gain a Favorite star.
- [x] Automated Explorer tests cover hover visibility and both persistent active-state cases.

## Offline behavior

- [x] Locally usable parts work without network connectivity or a server.
- [x] Server-dependent actions use the central `connectivity/capabilities` boundary.
- [x] Offline mode triggers no silent requests and does not cache workspace or user data without explicit control.
- [x] Offline, reconnection, and server-unavailable states are not applicable: this is local Explorer rendering and reuses existing checked-context and Favorite workflows.

## Existing capabilities

- Inspected libraries and project abstractions: React Complex Tree owns generic tree interaction; `ExplorerPanel` provides the custom file-row controls; the existing checked-tree state exposes checkbox state and the Favorite lifecycle exposes active star state.
- Reusable APIs, components, or utilities: `ExplorerPanel` row renderer, `.tree-item-checkbox` and `.explorer-favorite-toggle` styles, the shared leading-slot layout, Favorite eligibility policy, and ExplorerPanel interaction tests.
- Custom logic is necessary because the visibility rule depends on the combined row-hover, checked-context, and Favorite states; no existing presentation abstraction models this rule.

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- enhancement
- explorer

## Implementation (2026-08-26)

### Key decisions

- Eligible editable-file controls retain their layout slots and use opacity/pointer-event changes, avoiding row reflow.
- The checkbox and Favorite star become visible on row hover or keyboard focus; checked, indeterminate, and active-Favorite states remain visible without hover.
- Existing React Complex Tree pointer and focus callbacks are still invoked before applying this presentation state.

### Files changed

- `app/src/components/ExplorerPanel.tsx`
- `app/src/styles/explorer.css`
- `app/src/__tests__/ExplorerPanel.test.tsx`

### Verification

- `npm run test` -- 577 passed, 1 skipped, 9 todo.
- `npm run typecheck` -- passed.

### Notes

- No blockers.
