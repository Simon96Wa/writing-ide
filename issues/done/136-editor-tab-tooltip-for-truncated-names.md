## What to build

When an editor tab's filename is visually truncated with an ellipsis, show the complete filename on hover. Reuse the existing global tooltip pattern and visual style used by Explorer entries and other application hover labels.

The tooltip is only needed for tabs whose filename is actually clipped; fully visible tab names must retain their current hover behaviour.

## Priority

Low

## Type

AFK

## Acceptance criteria

- [x] Hovering a tab whose visible filename is truncated (for example, shown with an ellipsis) shows its complete current filename in the existing global tooltip.
- [x] The tooltip uses the same component, delay, placement conventions, styling, and portal behaviour as Explorer tooltips; no separate browser-native or custom tab-tooltip style is introduced.
- [x] A tab whose filename fits fully in its available label width does not show a filename tooltip.
- [x] The tooltip content reflects filename changes immediately, including after a rename.
- [x] Hovering the tab close control continues to show its existing close action label and does not replace it with the filename.
- [x] The tab remains operable with mouse, keyboard, context-menu, preview, pinned, active, and dirty states exactly as before.
- [x] Automated tests cover truncated and non-truncated tabs, tooltip content after a rename, and the close-control tooltip behaviour.

## Existing capabilities

- Reusable APIs, components, or utilities: `GlobalTooltipLayer` and its `data-tooltip` contract already provide the established tooltip delay, placement, styling, and accessible `tooltip` role. Explorer tree rows use the same mechanism for full paths.
- Custom logic is necessary to determine whether the tab label is genuinely overflow-truncated before exposing the filename through the tooltip contract.

## Blocked by

- None

## Labels

- needs-triage

## Updates

- Decisions: Tab labels measure their own rendered overflow and only add the existing `data-tooltip` contract when they are truncated. The close button remains outside that contract.
- Files changed: `app/src/components/EditorPanel.tsx`, `app/src/__tests__/EditorPanel.test.tsx`.
- Tests: `npm.cmd test -- --run src/__tests__/EditorPanel.test.tsx` (53 passed), `npm.cmd run typecheck` (app).
